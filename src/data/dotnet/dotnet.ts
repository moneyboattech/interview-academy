import type { Module } from '@/types'

export const dotnetModules: Module[] = [
  {
    id: 'dotnet-m1',
    title: 'C# Fundamentals',
    blurb: 'Value vs reference, types vs polymorphism, LINQ internals, delegates & LINQ pipelines — the language layer every question sits on.',
    lessons: [
      {
        id: 'dotnet-value-reference',
        title: 'Value vs Reference, Class vs Struct',
        priority: 'must',
        minutes: 16,
        summary:
          'A struct variable IS the data; a class variable is an address to the data. Every copying, mutation and equality surprise in C# traces back to that one sentence.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A struct is a paper form you photocopy — hand it to someone, they scribble on their copy, yours is untouched. A class is a shared whiteboard — you hand someone a room number; whatever they erase on that board, everyone looking at it sees. Assigning a struct copies it; assigning a class copies only the room number.',
              },
              {
                type: 'p',
                text: 'A variable of value type (`int`, `struct`, `record struct`, enums) holds the data itself. A variable of reference type (`class`, `record`, arrays, delegates, interfaces, strings) holds a reference. Assignment, parameter passing and returns copy the **variable**, and that copy is either the whole payload or just the address.',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `var p1 = new Point { X = 1 }; // struct
var p2 = p1;                  // copy — p1.X is still 1 after this
p2.X = 99;

var o1 = new Order();         // class
var o2 = o1;                  // copies the reference — same object
o2.Total = 99;                // o1.Total is now 99 too

struct Point { public int X { get; set; } }`,
                caption: 'Same assignment statement, two completely different effects.',
              },
              {
                type: 'callout',
                tone: 'why',
                title: 'Why structs exist',
                text: 'Copying small data is cheap and keeps the GC out of it — 10,000 `int` values in an array are one contiguous block, no per-element object header, no GC pressure. That is why entities like `DateTime`, `Guid`, `decimal` and spans are structs. Use classes when identity matters (same object shared across systems) or the type is large/mutable; use structs for small (~16 bytes is the folklore ceiling), immutable, value-like data. Mutating a "readonly field" of a struct silently copies it — a classic bug.',
              },
              {
                type: 'table',
                headers: ['Aspect', 'Value type (struct)', 'Reference type (class)'],
                rows: [
                  ['Assignment', 'Copies the full payload', 'Copies the reference'],
                  ['Lives', 'Stack (locals) or inline in object/array', 'Managed heap, GC-managed'],
                  ['Default (0) value', 'All-zero instance, not null', 'null reference'],
                  ['Equality', 'Field-wise by default', 'Identity by default (ReferenceEquals)'],
                  ['Inheritance', 'None — implicitly sealed', 'Single base class, virtual methods'],
                  ['Modern C#', '`record struct`', '`record class`'],
                ],
              },
              {
                type: 'qa',
                question: 'Does a struct always live on the stack?',
                answer:
                  'No — only when it is a local captured nowhere async. Structs that are fields of a class live inline inside that object on the heap; elements of an array live inside the array object; captured or yielded locals get lifted to the heap by the compiler (closures, async state machines).',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'What the runtime does for each case',
                steps: [
                  { title: 'Local struct', detail: 'The JIT reserves N bytes of the stack frame. No object header, no GC root — it dies when the frame unwinds.' },
                  { title: 'Local class variable', detail: 'The stack slot holds 8 bytes (x64) pointing into the heap. The pointee has a header: sync block index + method table pointer (~16 bytes overhead) before your fields even begin.' },
                  { title: 'Boxing', detail: 'When a struct is cast to an interface or object, the runtime allocates a heap box, copies the payload in, and the variable now holds the box address. Unboxing copies it back out. Every `interface` call on a struct can box.' },
                  { title: 'Interface call on struct', detail: 'Even without visible boxing in modern C#, an interface call on a struct still goes through boxing or a constrained call; `where T : struct` generics keep things unboxed by inlining the concrete type.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `IComparable boxed = (IComparable)new Point(); // box: heap allocation
int n = 5;
object o = n;      // box — heap allocation happens here
int back = (int)o; // unbox — copy out; wrong cast throws InvalidCastException

// The silent boxing trap in string interpolation of a struct
Debug.Assert(((IFormatProvider)default(MyProvider)).ToString != null); // example only
_ = $"value: {n}"; // int boxes here via IFormattable/ICustomFormatter paths`,
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Assignment: struct vs class',
                props: {
                  steps: [
                    { node: 'int x = 5;', narration: 'Value copy of 4 bytes', detail: 'The stack slot of the target receives the bits of the source. Nothing shared, nothing tracked.' },
                    { node: 'Point p2 = p1;', packet: 'copy all fields', narration: 'Whole struct copied', detail: 'Field-by-field copy; sizes are known at JIT time. Cost scales with struct size.' },
                    { node: 'Order o2 = o1;', packet: 'copy 8-byte ref', narration: 'Only the address copied', detail: 'Two stack slots now point at one heap object. Mutations through either slot are visible to both.' },
                    { node: 'GC', packet: 'tracks object', narration: 'Heap object remains alive while any reference exists', detail: 'The GC enumerates live references — copy of the reference does not change the object count.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// readonly field of a mutable struct — the classic silent-copy bug
class Counter
{
    private readonly MutableStruct _m = new();
    public int Get() { _m.Increment(); return _m.Value; } // Increments a COPY; _m.Value unchanged
}
struct MutableStruct { public int Value; public void Increment() => Value++; }

// Fix: make structs immutable, or expose it non-readonly and mutate directly.`,
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical API-layer decision: a `GeoPoint { double Lat; double Lng; }` as a `readonly record struct` for price calculations (cheap stack copies, no GC), but the `Customer` that the order flow mutates and passes across service boundaries is a `class` — identity and shared mutation are exactly what you want. In hot paths (parsers, math libs) teams reach for `ref struct` like `Span<char>` and `readonly struct` to dodge both GC and accidental copies.',
              },
              {
                type: 'qa',
                question: 'Why are strings reference types, not value types?',
                answer:
                  'Strings are immutable, variable-size, and shared across the program — interning and cross-library sharing only make sense as heap objects. Value types must have a fixed size the compiler can copy; string length is unbounded.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Value type = the variable holds the data itself (struct, enum, primitives).',
                  'Reference type = the variable holds an address to a heap object (class, record, string, arrays).',
                  'Boxing = wrapping a struct in a heap object to use it as object/interface.',
                  'Copy semantics = what assignment duplicates (payload vs reference).',
                  'Immutability = type cannot be changed after construction, enabling safe sharing.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Assignment on a struct copies the whole value; on a class it copies the reference.',
          'Structs avoid heap allocations only as locals/arrays; boxing reintroduces the heap.',
          'Make structs small, immutable, and prefer `readonly record struct` in modern code.',
          'readonly fields of mutable structs silently copy — a classic interview bug.',
          'Classes buy identity and inheritance; structs buy locality and GC-free copies.',
        ],
        terminology: [
          { term: 'Value type', def: 'Type whose variable contains the data itself' },
          { term: 'Reference type', def: 'Type whose variable contains a heap address' },
          { term: 'Copied struct', def: 'Field-wise duplicate created by assignment' },
          { term: 'Boxing', def: 'Heap allocation wrapping a struct into an object/interface' },
        ],
        mentalModel:
          'structs = photocopies; classes = shared whiteboards. Ask "what got copied?" every time assignment or a parameter crosses a boundary.',
        thirtySecondAnswer:
          'Value types (structs, enums) hold their data in the variable, so assignment, parameters, and returns copy the payload. Reference types (classes, records, strings) hold an address, so assignment gives two variables the same heap object, and mutations through either are visible to both. Structs also dodge the managed heap when used as locals, but boxing — e.g. casting to an interface — brings the allocation back. I default to classes for identity/mutability and immutable readonly record structs for small value-like types, and I check for the readonly-field mutation trap.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain the difference between struct and class, and when you reach for each.',
            answer:
              'Struct = value type: copies payload, no heap/GC as a local, no inheritance, always non-null default. Class = reference type: copies reference, identity semantics, heap allocation + GC, inheritance and virtual dispatch. Structs for small, immutable value-like data (points, money, keys); classes for entities with identity/mutability or anything large.',
            explanation: 'The canonical opener; the depth signal is the boxing trap and when structs still allocate.',
            testing: 'Whether "struct is on the stack" means a flat rule or a nuanced rule.',
            commonWrong: 'Saying "structs are only for legacy/perf" or "structs always live on the stack".',
          },
          {
            kind: 'concept',
            question: 'Can a struct ever cause a heap allocation?',
            answer: 'Yes — boxing (casting to object/interface, storing in ArrayList/object, non-generic reflection, calling IFormatProvider-based APIs via $-interpolation in some paths), and arrays of structs are one heap object. Also closures/enumerators that capture struct locals.',
            explanation: 'Distinguishes "GC-free" from "never allocates".',
            testing: 'Understanding when heap is reintroduced despite a value type.',
            commonWrong: 'Blindly saying "structs never allocate".',
          },
          {
            kind: 'concept',
            question: 'How does a `readonly` field of a struct behave differently from a class?',
            answer:
              'The compiler protects readonly reference fields from rebinding, but calls on a readonly struct field defensively clone the struct before invoking a non-readonly method — so mutations happen on a discarded copy. For classes, "readonly" only prevents reassigning the reference; the object itself stays fully mutable.',
            explanation: 'The silent-copy bug is a favourite interview trap.',
            testing: 'Nuance of copy semantics under defensive copies.',
            commonWrong: 'Assuming readonly makes an object immutable or that mutating a readonly struct works.',
          },
          {
            kind: 'scenario',
            question: 'A hot path iterates over 1M rows and calls `row.Id` then orders via `List<KeyValuePair<Guid,int>>`. What type choices matter?',
            answer:
              'Guid is a 16-byte struct; storing it in a list avoids boxing unless you put it in an object or interface slot. Iteration copies the pair each step — use `ref readonly` on the enumerator or Span-based iteration if the struct is large. Avoid string keys per row if Guid already exists.',
            explanation: 'Copy cost and boxing at the boundaries.',
            testing: 'Performance reasoning backed by semantics, not vibes.',
            commonWrong: 'Reaching for classes "because they are faster" when the actual cost is box/copy.',
          },
          {
            kind: 'scenario',
            question: 'Your struct is 128 bytes and you pass it between layers of an API. Where does the performance go?',
            answer:
              'Copy everywhere — parameter copying, stack copies at call sites, possibly defensive copies in readonly contexts. Better: make it a class or use `in` parameter / `ref readonly` returns, or shrink the type. Measure with BenchmarkDotNet; often the class is faster purely from copy avoidance.',
            explanation: 'Copy overhead proportional to size.',
            testing: 'Knowing struct copy cost is size-proportional.',
            commonWrong: 'Assuming structs are always faster.',
          },
          {
            kind: 'followup',
            question: 'You changed a struct field inside a method taking a `ref` parameter and the change disappeared. Why?',
            answer:
              'Most likely the method received a copy (no `ref`), or it wrote to a `this` copy caused by a readonly field, or you awaited/iterated inside an iterator/async path where the local was hoisted and a copy was mutated. Adding `ref`/`ref this` or removing readonly fixes it.',
            explanation: 'Debugging copy semantics in real code.',
            testing: 'Whether they can diagnose rather than guess.',
            commonWrong: 'Thinking structs are "broken" or blaming the GC.',
          },
        ],
        sources: [
          { label: 'Value types — C# docs', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/value-types' },
          { label: 'Boxing and unboxing', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/types/boxing-and-unboxing' },
        ],
      },
      {
        id: 'dotnet-interface-abstract',
        title: 'Interface vs Abstract Class & Polymorphism',
        priority: 'must',
        minutes: 13,
        summary:
          'An interface promises what a type can do and nothing else; an abstract class shares how a family does part of it. Choose by ownership: interface = contract across unrelated types, abstract class = shared skeleton among related ones.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'An interface is a job posting — "must speak fluent SQL" — and any candidate from any background qualifies. An abstract class is a family recipe that some relatives hand-copied and extended — you inherit the dough and fill the topping. You can satisfy many job postings, but you only have one biological family.',
              },
              {
                type: 'p',
                text: 'An **interface** declares a contract with no state and (traditionally) no implementation; a type can satisfy many. An **abstract class** provides partial implementation, fields, constructors and protected members, but a type gets exactly one. Modern C# blurs both via default interface methods (DIM) and records, but the design intent — capability vs shared skeleton — remains the interview core.',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Capability contract — unrelated types can satisfy it
public interface IPayment
{
    Task<PaymentResult> ChargeAsync(decimal amount, CancellationToken ct);
}

// Shared skeleton — related implementations reuse the plumbing
public abstract class PaymentGatewayBase(string merchantId) : IPayment
{
    protected string MerchantId { get; } = merchantId; // state only abstract classes can hold
    public async Task<PaymentResult> ChargeAsync(decimal amount, CancellationToken ct)
    {
        Validate(amount);                       // template method
        return await ChargeCoreAsync(amount, ct);
    }
    protected abstract Task<PaymentResult> ChargeCoreAsync(decimal amount, CancellationToken ct);
    protected virtual void Validate(decimal amt) { /* default, overridable */ }
}`,
              },
              {
                type: 'table',
                headers: ['Aspect', 'Interface', 'Abstract class'],
                rows: [
                  ['Multiple', 'A type implements many', 'Single inheritance only'],
                  ['State / fields', 'No instance fields (static fields allowed)', 'Full instance state'],
                  ['Constructors', 'None', 'Yes — enforces initialisation order'],
                  ['Access modifiers', 'Members are public-ish (C# 8+ allows modifiers)', 'Full spectrum incl. protected'],
                  ['Versioning', 'Default interface methods (C# 8+), but brittle', 'Adding non-abstract member is safe'],
                  ['DI fit', 'Natural — registrations bind interface to impl', 'Used when implementation sharing is real'],
                ],
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The "interface = abstraction" myth',
                text: 'An interface with one concrete implementation in your codebase is a ceremony, not an abstraction — you can\'t inject a second one anyway. Interfaces pay at real variation points: the payment provider, the clock, the token signer, the thing you actually fake in tests. Otherwise inject the concrete class (DI supports that fine).',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'p',
                text: 'Virtual dispatch on a class goes through the **method table (vtable)**: each override slot is patched when the derived type is loaded. Interfaces use a different mechanism — historically interface dispatch tables and now mostly a form of **virtual stub dispatch**: the runtime resolves callsite→method once and caches a stub, so the second call onwards costs near a class call but the first is slower. Sealed methods and **devirtualisation** (when the JIT proves the concrete type) remove dispatch entirely and enable inlining — one reason `sealed` is a perf keyword.',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Devirtualisation & the sealed keyword
class Repository : IRepository
{
    public IQueryable<Order> Orders() => _db.Orders;    // interface call — dispatch
    public sealed override string ToString() => "..."; // sealed override can be devirtualised
}
// Default interface methods (C# 8+): the runtime does a form of interface method resolution;
// boxing of structs implementing interfaces happens even more eagerly with DIM.`,
              },
              {
                type: 'qa',
                question: 'Can an interface expose an implementation today?',
                answer:
                  'Yes — default interface methods (C# 8+) let interfaces ship bodies, plus static/abstract/virtual interface members and even private helpers. It is a versioning and trait-like tool, but you still cannot store per-instance state in the interface, and structs implementing the interface box when you use those members.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Call to IRepository.ChargeAsync — what actually happens',
                props: {
                  steps: [
                    { node: 'charge.ChargeAsync(…)', packet: 'interface call', narration: 'Call goes through an interface slot, not a direct address', detail: 'The static type is the interface; the concrete method is discovered at runtime.' },
                    { node: 'stub lookup', narration: 'Runtime resolves the concrete type’s method', detail: 'First call costs a lookup; the runtime caches a stub for that callsite+type pair.' },
                    { node: 'vtable slot', narration: 'Virtual dispatch into StripeGateway.ChargeAsync', detail: 'The override executes; for structs this whole path may involve a box.' },
                    { node: 'JIT devirtualises?', narration: 'If concrete type is provable, call becomes direct + inlinable', detail: 'Sealing and making fields non-virtual helps the JIT eliminate dispatch.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'In a typical ASP.NET Core service the DI containers bind `IPaymentGateway → StripeGateway`, `IClock → SystemClock`, `IJwtSigner → RsaJwtSigner` — each genuinely varied or faked in tests. Meanwhile `OrderPricingService` stays a plain class: no interface, nothing varies about arithmetic. The team that interfaces everything ends up with `IFooFactory`, `IFooFactoryFactory` and an untestable maze; the team that interfaces only variation points keeps the same test coverage with half the files.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'vs Java',
                text: 'Java interfaces gained default methods after 1.8 like C# 8 DIMs, but still cannot hold instance state; C# abstract classes can. C# supports explicitly implemented interface members (no public pollution), Java always exposes interface methods publicly. .NET interfaces can also declare static abstract members (generics math in .NET 7+) — no Java equivalent.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              {
                type: 'list',
                items: [
                  'Contract = set of capabilities a type promises; interfaces define only contracts.',
                  'Template method = abstract base implements the skeleton and delegates gaps to overrides.',
                  'Default interface method (DIM) = concrete body inside an interface (C# 8+).',
                  'Devirtualisation = JIT converting a virtual/interface call to a direct, inlinable call.',
                  'Explicit interface implementation = member visible only through the interface type.',
                ],
              },
            ],
          },
        ],
        takeaways: [
          'Interface = capability contract, many per type; abstract class = shared skeleton, one per type.',
          'Only abstract classes hold instance state, constructors and protected members.',
          'Default interface methods exist since C# 8 but cannot replace real instance state.',
          'Interfaces pay off only at genuine variation/test seams — not single-impl ceremony.',
          'sealed and concrete typing enable devirtualisation — a real performance lever.',
        ],
        terminology: [
          { term: 'Abstract class', def: 'Partial implementation with state; single-inheritance base' },
          { term: 'Default interface method', def: 'Concrete body inside an interface (C# 8+)' },
          { term: 'Devirtualisation', def: 'JIT replacing virtual calls with direct calls when the type is provable' },
          { term: 'Explicit implementation', def: 'Interface member callable only via the interface' },
        ],
        mentalModel:
          'Interface = job posting (many possible employers); abstract class = family recipe (one lineage, shared steps). Ask: is this a capability or a skeleton?',
        thirtySecondAnswer:
          'Interfaces define capability contracts with no instance state — a class can satisfy several — and abstract classes provide a shared partial implementation with fields, constructors and protected members, one per class. I use abstract classes for template-method patterns where plumbing is genuinely shared, interfaces for cross-cutting contracts I will substitute in tests or DI. Modern C# blurs the edge with default interface methods, which handle versioning scenarios but still cannot store per-instance state.',
        interview: [
          {
            kind: 'concept',
            question: 'When would you choose an abstract class over an interface?',
            answer: 'When related implementations share real code and state: fields, constructors, protected helpers, base-implementation hooks. Template-method patterns and library/framework base classes are the classic cases. Interface when capability cuts across unrelated types or when you need multiple inheritance of contracts.',
            explanation: 'Tests design judgement rather than a memorised table.',
            testing: 'Whether they know abstract classes hold state and code.',
            commonWrong: '"Always prefer interfaces" as a blanket rule ignoring shared implementation.',
          },
          {
            kind: 'concept',
            question: 'What changed in interfaces with C# 8, and what did not?',
            answer: 'Defaults (DIM), static/virtual/abstract members, access modifiers on members, private helpers. Unchanged: no per-instance state, no constructors, no fields; structs boxing when used as interfaces; DIM calls require a runtime target-typing and cannot be invoked via base-class semantics.',
            explanation: 'Language evolution knowledge is a senior-signal.',
            testing: 'Awareness of C# 8+ features beyond schoolbook definitions.',
            commonWrong: 'Believing DIMs make interfaces fully equivalent to abstract classes.',
          },
          {
            kind: 'concept',
            question: 'Why does sealing a class or method sometimes make code faster?',
            answer: 'The JIT can prove the concrete type at the callsite and devirtualise the call — turning indirect dispatch into a direct, inlinable one. Sealing removes the possibility of further overrides, allowing this even from a base-class variable. Effect: measurable in hot loops, invisible on cold code.',
            explanation: 'Dispatch mechanisms matter for perf reasoning.',
            testing: 'Whether they see `sealed` as a design AND perf keyword.',
            commonWrong: 'Claiming sealed always speeds things up, or that all virtual calls are costly.',
          },
          {
            kind: 'scenario',
            question: 'Your team enforces "every class gets an interface". You joined mid-project. How do you push back constructively?',
            answer: 'Show the cost: one interface + one impl doubles boilerplate, DI registrations grow, and mocks are still needed while the concrete class could be faked with `NSubstitute`/`Moq` only for real seams. Propose a rule: interface only when there are ≥2 real implementations, the type is a true seam (external service, clock, signer), or it crosses a module boundary.',
            explanation: 'Design pragmatism over dogma.',
            testing: 'Ability to argue with reasons, not opinion.',
            commonWrong: 'Either accepting the rule silently or fighting with abstract "clean code" language.',
          },
          {
            kind: 'scenario',
            question: 'A third-party API gateway must be swappable, but your current code calls a concrete `AdyenClient`. What design do you apply?',
            answer:
              'Extract the narrow operations your app actually uses into an `IPaymentGateway` (not a fat mirror of Adyen), implement an adapter `AdyenGateway : IPaymentGateway` wrapping `AdyenClient`, register in DI, and keep the concrete client untested-adjacent. Tests fake `IPaymentGateway` cheaply.',
            explanation: 'Adapter + hexagonal seam pattern.',
            testing: 'Can move from concept to a concrete refactor.',
            commonWrong: 'Generating a 1:1 interface of the Adyen surface — a leaky fat contract.',
          },
          {
            kind: 'followup',
            question: 'You add a method to a widely implemented interface. What happens to implementers?',
            answer:
              'Abstract-class style base classes get a default implementation automatically via inheritance. Interfaces break every direct implementer — unless you ship it as a default interface method, which is opt-in and can be ignored. This asymmetry is why library authors historically avoided non-sealed interfaces as public contracts, or added extension methods instead.',
            explanation: 'Versioning story of contracts.',
            testing: 'Understanding interface contract rigidity.',
            commonWrong: 'Claiming adding a member to an interface is always source-safe.',
          },
        ],
        sources: [
          { label: 'Interfaces — C# docs', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/keywords/interface' },
          { label: 'Default interface methods tutorial', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/advanced-topics/interface-implementation/default-interface-methods-versions' },
        ],
      },
      {
        id: 'dotnet-generics',
        title: 'Generics, Collections & Dictionaries',
        priority: 'must',
        minutes: 14,
        summary:
          'Generics are type-safe templates the runtime specialises per value type; collections are contracts with complexity guarantees — `Dictionary<K,V>` is O(1) lookup made possible by `IEquatable<K>` and hashing, and every collection you pick is a trade between memory, ordering and lookup cost.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Generics are like a coffee machine that takes any cup: the machine (List<T>, Dictionary<K,V>) is one piece of engineering, but it works correctly with espresso cups or travel mugs because the cup type is a parameter. Java erases the type at runtime (the same machine); .NET keeps it — a `List<int>` really is a list of ints at runtime, no boxing.',
              },
              {
                type: 'p',
                text: '**Generics** let types be parameters: `List<T>`, `Dictionary<TKey,TValue>`, `Func<T,TOut>`. Unlike Java’s type erasure, .NET generics are **reified** — the CLR creates specialised code. For value types the JIT specialises per concrete struct (no boxing, no shared code); for reference types the runtime shares one instantiation since pointers are the same size. Collections add complexity contracts: `List<T>` O(1) index / O(n) insert, `Dictionary<K,V>` O(1) average lookup, `HashSet<T>` membership, `SortedDictionary` O(log n), `ConcurrentDictionary` thread-safe with lock-striped writes.',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Generic with constraints — type-safe without reflection
public class Repository<TEntity>(AppDbContext db) where TEntity : class, IEntity
{
    public Task<TEntity?> FindAsync(Guid id) => db.Set<TEntity>().FindAsync(id).AsTask();
}

// Dictionary usage & the classic traps
var counts = new Dictionary<string, int>();
counts.TryGetValue("orders", out var n); // read — no exception, no mutation
counts["orders"] = n + 1;                 // upsert
if (!counts.ContainsKey("users")) counts.Add("users", 0); // two lookups; indexer does it in one

// Custom key? IEquatable<K> and GetHashCode are what makes it valid.
public record OrderKey(Guid CustomerId, DateOnly Day); // record auto-implements both`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The three dictionary traps',
                text: '1) Mutable class as key: mutate it after insertion and the entry becomes unreachable-by-value — hash bucket mismatch. 2) Overridden `Equals` without matching `GetHashCode` (or vice versa) — dictionaries silently misbehave. 3) `Add` vs indexer: `Add` throws on duplicates, the indexer overwrites — picking the wrong one is a real production bug.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'What a Dictionary<K,V> does on TryGetValue',
                steps: [
                  { title: 'Hash the key', detail: 'Calls `GetHashCode()` on the key (null → ArgumentNullException). The runtime folds the hash: `(uint)hashCode % bucketsLength-ish` in newer versions with a Fibonacci-style multiplication — the modulo is cheap on power-of-two table sizes.' },
                  { title: 'Locate the bucket', detail: 'An int[] of buckets maps hash → chain of entries. Entries live in one contiguous array of structs (`Entry[]`) — no linked list per bucket in the modern .NET core implementation.' },
                  { title: 'Walk the chain comparing', detail: 'For each entry in the chain, compare stored hash, then call `Equals(key, entry.Key)` — that is why `IEquatable<K>` beats `Equals(object)`; the latter boxes on struct keys.' },
                  { title: 'Resize on growth', detail: 'When count approaches the capacity threshold, the table resizes to the next prime (or power of two in .NET 9+ Dictionary change) and rebuckets every entry — an O(n) hiccup. Pre-size when you know the count.' },
                  { title: 'Remove = tombstone', detail: 'Deletions mark a free slot in a free-list; the array does not compact. Long-running mutable dictionaries can hold capacity long after the data is gone.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Dictionary lookup — bucket → chain → equality → resize',
                props: {
                  steps: [
                    { node: 'key', packet: 'GetHashCode()', narration: 'Hash folded to a table index', detail: 'HashCode is not the slot — it is mapped through the bucket table to reduce clustering.' },
                    { node: 'buckets[HashIndex]', packet: 'entry index', narration: 'Bucket points into the entry array', detail: 'Buckets and entries are two separate arrays; buckets store int indices.' },
                    { node: 'entries[i]', packet: 'Equals check', narration: 'Chain walk comparing stored hash then key equality', detail: 'Matching stored hash first avoids expensive equality calls on false hits.' },
                    { node: 'value out', packet: 'O(1) average', narration: 'Returns the value or fails after the chain ends', detail: 'Worst case O(n) when all keys collide — e.g. adversarial hashing; ASP.NET Core rate limiting uses keyed hashing for resilience.' },
                  ],
                },
              },
              {
                type: 'table',
                headers: ['Collection', 'Lookup', 'Insert', 'Ordering', 'Thread-safe'],
                rows: [
                  ['List<T>', 'index O(1), search O(n)', 'amortised O(1) end / O(n) middle', 'insertion order', 'no'],
                  ['Dictionary<K,V>', 'O(1) avg', 'O(1) avg', 'unordered', 'no'],
                  ['HashSet<T>', 'O(1) avg', 'O(1) avg, dedupe', 'unordered', 'no'],
                  ['SortedDictionary<K,V>', 'O(log n)', 'O(log n)', 'sorted by key', 'no'],
                  ['ConcurrentDictionary<K,V>', 'O(1) avg', 'lock-striped / fine-grained', 'unordered', 'yes'],
                  ['ConcurrentBag<T>', 'n/a (no key)', 'O(1) thread-local', 'no order', 'yes'],
                ],
              },
              {
                type: 'qa',
                question: 'Why is a big generic `Dictionary<Guid, byte[]>` sometimes slower than a `List<(Guid,byte[])>` for <100 entries?',
                answer:
                  'Hash + buckets + chaining overhead and cache misses beat linear scan at tiny N. A `List<T>` or `FrozenDictionary`/array scan is cache friendly. Modern .NET optimises small dictionaries by avoiding allocs, but the rule stands: for N under a few dozen, linear beats hash.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A rate-limiting middleware keeps `Dictionary<string, TokenBucket>` per client IP protected by a `ConcurrentDictionary<string, SemaphoreSlim>` for contention, and a `MemoryCache` (which is itself a hash-based structure with expiration + size limits) for hot lookup. A service with hot, read-mostly keys builds the snapshot once at startup into a `FrozenDictionary<string, Price>` (.NET 8+) because reads are 99.99% and writes are none.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'vs Java',
                text: '.NET generics are reified; Java’s are erased (no `new T()`, no `T[]`, runtime casts). Java’s `HashMap` uses treeified bins at high collision (O(log n)); .NET `Dictionary` does not treeify and relies on hash quality — a DoS vector mitigated by keyed hashing in newer .NET. Java has no direct `FrozenDictionary`; .NET adds `FrozenDictionary`/`FrozenSet` for read-optimised lookup.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Reified generics = runtime keeps the type parameter (unlike Java erasure).',
                'Generic constraint = `where T : class|struct|new()|BaseType|IContract` narrowing what T can be.',
                'Hash bucket = index of the entry array a hash maps to.',
                'IEquatable<T> = strongly typed equality avoiding `object` boxing.',
                'FrozenDictionary = read-optimised immutable lookup (.NET 8+).',
              ] },
            ],
          },
        ],
        takeaways: [
          '.NET generics are reified — no boxing for value-type T, runtime-specialised code.',
          'Dictionary lookup correctness rests on Equals + GetHashCode agreement.',
          'Mutable keys and Add-vs-indexer confusions are the two top dictionary bugs.',
          'Pick collections by access pattern, not by habit — dictionary is not always right at small N.',
          'FrozenDictionary and ConcurrentDictionary are the read-optimised and thread-safe shapes.',
        ],
        terminology: [
          { term: 'Reified generics', def: 'Type parameters preserved at runtime (C#/CLR)' },
          { term: 'Constraint', def: '`where` clause restricting what T can be and enabling typed usage' },
          { term: 'Hash bucket', def: 'Table slot hash maps; collisions chain to entries' },
          { term: 'FrozenDictionary', def: 'Immutable, highly-optimised read dictionary (.NET 8+)' },
        ],
        mentalModel:
          'Generics = the code is written once against a parameter; collections = data structures with published O() contracts. Dictionary = hash → bucket → equals chain.',
        thirtySecondAnswer:
          'Generics in .NET are reified, so `List<int>` is a real runtime type — the JIT specialises for value types and avoids boxing. Collections differ by access pattern: List for ordered/append-heavy, Dictionary/HashSet for O(1) hashed membership, SortedDictionary for ordered iteration, ConcurrentDictionary when threads race. Dictionary correctness hinges on GetHashCode and Equals agreeing on the key type — and `Add` throwing vs the indexer overwriting is a common bug. For read-mostly large datasets I reach for FrozenDictionary; for tiny N, a linear List often wins on cache locality.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through the internals of Dictionary<TKey,TValue> lookup.',
            answer: 'Hash the key via GetHashCode, fold it to a bucket index, walk the bucket chain in a flat entries array comparing stored hash then Equals, resize (O(n) rehash) when load factor exceeded, and use free-list tombstones after removals. Average O(1), worst O(n).',
            explanation: 'Deeper than "it’s a hash map".',
            testing: 'Understanding hash-table mechanics and resize costs.',
            commonWrong: 'Claiming lookups are always O(1) or ignoring the resize hiccup and tombstones.',
          },
          {
            kind: 'concept',
            question: 'Why do generic methods sometimes box value types, and how do you avoid it?',
            answer: 'A struct cast to an interface (e.g. `IComparable<T>` used via non-generic `IComparer`), a call through `object`, or a generic where the runtime cannot specialise (`where T : struct` with interface-constraint virtual calls) can still box. Avoid with generic constraints (`where T : struct, IComparable<T>`), `ConstrainedCall` via generics, or `Span<T>`-based APIs.',
            explanation: 'Tests that generics are not universally allocation-free.',
            testing: 'Knowing the leak points of reified generics.',
            commonWrong: 'Saying generics eliminate boxing completely.',
          },
          {
            kind: 'concept',
            question: 'Difference between C# generics and Java generics?',
            answer: 'C# reifies — runtime type carries T, value types specialised, reflection sees it. Java erases — one class, `T` erased to Object/bounds, casts at use sites, no primitive specialisation, no `new T()`. C# additionally has variance declarations (`in`/`out`), static abstract interface members, and `where T : unmanaged`-style constraints.',
            explanation: 'Cross-language comparison is a senior-signal.',
            testing: 'Whether the candidate knows the runtime model, not just syntax.',
            commonWrong: 'Assuming both behave the same because the syntax resembles each other.',
          },
          {
            kind: 'scenario',
            question: 'Your Dictionary<string,int> keeps growing memory even after clearing keys — why and what do you change?',
            answer:
              "`Clear()` does not shrink the buckets/entries arrays — capacity is retained, and long-running services can also have tombstone bloat. Replace or recreate the dictionary periodically, or switch to `ConcurrentDictionary`/periodic `TrimExcess()` (List has it; Dictionary replaced rather than trimmed). Also check for key retention via closures.",
            explanation: 'Real debugging of memory growth.',
            testing: 'Understanding capacity retention as a leak vector.',
            commonWrong: 'Believing removing entries frees memory.',
          },
          {
            kind: 'scenario',
            question: 'You need a cache of hot route keys with per-key expiry, accessed by 50 threads. What collection do you use?',
            answer:
              '`IMemoryCache` on top of `ConcurrentDictionary`-backed storage, or a `ConcurrentDictionary<string, Lazy<T>>` with explicit expiry sweeps. Avoid `Dictionary` + `lock` — the write contention dominates. `Lazy` avoids duplicate expensive loads; per-key expirations via a timer sweeper or `IMemoryCache`.',
            explanation: 'Collections choice under contention.',
            testing: 'Practical concurrency + caching thinking.',
            commonWrong: 'Reaching for `lock(Dictionary)` and serialising reads unnecessarily.',
          },
          {
            kind: 'followup',
            question: 'How would you make a custom type safe as a Dictionary key?',
            answer:
              'Override Equals and GetHashCode together (or implement `IEquatable<T>`), make the key immutable (record does both), never mutate fields after insertion, and include every field that participates in equality in the hash. Optionally implement `IEqualityComparer<T>` for external control.',
            explanation: 'Follow-up drill on hash correctness.',
            testing: 'Whether they think about hash-equality pairing as one unit.',
            commonWrong: 'Overriding only Equals, or using a mutable class as key.',
          },
        ],
        sources: [
          { label: 'Generics in .NET', url: 'https://learn.microsoft.com/en-us/dotnet/standard/generics/' },
          { label: 'Collections and data structures', url: 'https://learn.microsoft.com/en-us/dotnet/standard/collections/' },
          { label: 'FrozenDictionary', url: 'https://learn.microsoft.com/en-us/dotnet/api/system.collections.frozen.frozendictionary-2' },
        ],
      },
      {
        id: 'dotnet-linq',
        title: 'LINQ & Extension Methods',
        priority: 'must',
        minutes: 15,
        summary:
          'LINQ queries are pipelines of lazily-evaluated iterators; the same expression compiles to either in-memory `IEnumerable` loops or SQL trees depending on the source, and every mistake — double enumeration, captured variables, IEnumerable over DB — is a runtime surprise, not a compile error.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'An `IEnumerable` is an assembly line: the conveyor is switched off until someone pulls a part. Your LINQ chain is a set of stations bolted onto that line — nothing runs when you build the chain; each pull (MoveNext) carries one item through all stations. `ToList` is you picking up the whole batch at once; every other pass pulls the line all over again.',
              },
              {
                type: 'p',
                text: '**LINQ** is three shapes of the same idea: LINQ-to-Objects (`IEnumerable<T>` extension methods), LINQ-to-Entities (`IQueryable<T>` translated to SQL by a provider like EF Core), and Parallel LINQ. The chain syntax is compiler sugar for method calls; lambdas are delegates for LINQ-to-Objects but **expression trees** for `IQueryable`. Deferred execution means nothing happens until enumeration — and mutating a captured variable after building the query can change what it yields.',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Same-looking query, two totally different executions
IEnumerable<Order> local = orders.Where(o => o.Total > 100);        // compiled delegate
IQueryable<Order> fromDb = db.Orders.Where(o => o.Total > 100);     // expression tree → SQL

// Deferred execution + capture — classic bug
var actions = new List<Func<int>>();
for (int i = 0; i < 3; i++) actions.Add(() => i);   // foreach: captured, for-loop: all 3
actions.Select(f => f()).ToList();                   // [3,3,3] with C# <5 rules; today foreach is per-iteration

// Deferred + double enumeration
var evens = numbers.Where(n => n % 2 == 0);          // nothing ran
var first = evens.First();                            // now the full source is scanned
var count = evens.Count();                            // scanned AGAIN — side effects double`,
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'What a Where().Select().ToList() chain does',
                steps: [
                  { title: 'Chain builds pipe wrappers', detail: 'Where returns `WhereSelectEnumerable` — a struct implementing IEnumerable. Building the chain is pure allocation of small wrappers (compiler often fuses them into one class with `Where+Select` optimisations) — no work performed.' },
                  { title: 'ToList enumerates once', detail: 'ToList calls MoveNext on the wrapper, which pulls from the source, applies the predicate, yields into the List<T> as it grows — one pass, amortised growth.' },
                  { title: 'Compiler fusion', detail: '.NET\'s LINQ implementation specialises common chains (Where→Select→ToList) so fewer wrapper objects are created and delegates are inlined by the JIT.' },
                  { title: 'IQueryable path instead', detail: 'Where returns an IQueryable wrapping a **Constant/MethodCall expression tree**. Nothing executes; `ToList` triggers `IQueryProvider.Execute`, which the provider (EF Core) walks to build SQL, sends it, materialises entities.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'A query executing: Enumerable vs IQueryable',
                props: {
                  steps: [
                    { node: 'query built', packet: 'wrappers / tree', narration: 'Deferred — nothing has run', detail: 'LINQ-to-Objects stores delegates; IQueryable stores an expression tree.' },
                    { node: 'enumeration starts', packet: 'MoveNext', narration: 'First pull begins execution', detail: 'For in-memory: the source is iterated, each item pulled through the whole chain.' },
                    { node: 'provider (EF) translates', packet: 'SQL text', narration: 'Expression tree is converted to SQL', detail: 'Only methods the provider understands translate (`.Contains`, `Where`, joins, `Sum`); custom C# code cannot run in SQL and throws or silently misbehaves.' },
                    { node: 'materialise', packet: 'entities', narration: 'Rows become objects, once per enumeration', detail: 'Materialisation allocates and tracks entities; enumerating twice runs the query twice.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Extension methods: static methods in disguise — the sugar behind LINQ
public static class OrderExtensions
{
    public static IEnumerable<Order> HighValue(this IEnumerable<Order> src, decimal min) =>
        src.Where(o => o.Total >= min);
}
var bigOnes = orders.HighValue(500m); // compiler call: OrderExtensions.HighValue(orders, 500m)

// Extension on interface = the whole LINQ method surface works this way
// (they live as static methods on System.Linq.Enumerable).`,
              },
              {
                type: 'callout',
                tone: 'why',
                title: 'Deferred execution — why it exists',
                text: 'It lets a query express *intent* before you know the consuming shape: compose, paginate, sort late, and stream. Databases need it to build a single SQL. In-memory it saves O(n) intermediate lists. Cost: surprises when side effects, double enumeration, or captured variables are involved — mitigated by `ToList()`/materialising deliberately once you know you will read it more than once.',
              },
              {
                type: 'table',
                headers: ['Operator', 'Deferred?', 'What it does internally'],
                rows: [
                  ['Where / Select', 'yes', 'Iterator wrapper, pulls one-by-one'],
                  ['SelectMany', 'yes', 'Flattens one level (joins, expanding)'],
                  ['OrderBy', 'yes', 'Buffers + sorts at first enumeration'],
                  ['GroupBy', 'yes (buffers)', 'Key lookup into a lookup structure'],
                  ['ToList / ToArray / ToHashSet', 'terminal', 'Enumerate + store'],
                  ['First / Single / Any / Count / Sum', 'terminal', 'Consume the sequence (Count may enumerate all)'],
                  ['Join', 'yes', 'Builds a hash of right side, streams left'],
                ],
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'In a reporting endpoint, the team materialises only the page the UI shows: `db.Orders.AsNoTracking().Where(...).OrderByDescending(o => o.CreatedAt).Skip(page*size).Take(size).Select(o => new OrderSummary(...)).ToListAsync()`. Composing with `IQueryable` until the last moment keeps the SQL minimal. The bug they once hit: a `.Where(o => IsHighValue(o))` calling a private C# method — threw `InvalidOperationException` at runtime because it could not translate; they pushed the logic into an expression-friendly projection.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Deferred execution = nothing runs until enumeration.',
                'Expression tree = data representation of code, queryable/compilable.',
                'Materialisation = turning query results into objects once enumeration triggers.',
                'Extension method = static method callable with instance syntax on `this`-typed receiver.',
                'Iterator = state machine behind `yield return` implementing IEnumerable lazily.',
              ] },
            ],
          },
        ],
        takeaways: [
          'LINQ chains are wrappers — nothing runs until enumeration; materialise intentionally.',
          'IEnumerable and IQueryable are different beasts: delegates vs expression trees.',
          'Extension methods are compiler sugar for static calls on the first parameter.',
          'Double enumeration re-runs side effects and DB queries — materialise once when read more than once.',
          'Custom C# inside an IQueryable cannot translate to SQL — keep projections expression-friendly.',
        ],
        terminology: [
          { term: 'Deferred execution', def: 'Evaluation delayed until enumerated' },
          { term: 'Expression tree', def: 'Code as data, consumable by providers like EF Core' },
          { term: 'Extension method', def: 'Static method invoked with instance-call syntax' },
          { term: 'Materialisation', def: 'Producing concrete .NET objects from a query' },
        ],
        mentalModel:
          'LINQ = an assembly line described in advance; each pull moves one item through every station; the DB translation turns the whole chain into SQL only when you ask for the batch.',
        thirtySecondAnswer:
          'LINQ is a set of extension methods over IEnumerable and IQueryable with deferred execution — building a chain wraps the source in iterators, and only when you enumerate (ToList, First, foreach) does anything run. For in-memory sources, each item is pulled through every stage in one pass with the JIT able to fuse common chains. For IQueryable (EF Core), the chain builds an expression tree that a provider translates into SQL at materialisation — so custom C# that is not expressible in SQL fails at runtime, not compile time. I materialise deliberately once I know I will consume a query more than once.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain deferred execution and one concrete way it bites teams.',
            answer: 'Chains store the composition, not results; only enumeration executes. It bites via (a) double enumeration re-running queries/side effects, (b) captured variables evaluated late (loop variables, disposed DbContext), and (c) exceptions surfacing far from the query build. Mitigate by materialising once at the right boundary.',
            explanation: 'The most common LINQ interview opener.',
            testing: 'Do they think of LINQ as pipeline semantics or list operations?',
            commonWrong: 'Saying LINQ runs eagerly like SQL semantics.',
          },
          {
            kind: 'concept',
            question: 'IEnumerable vs IQueryable — what is actually different?',
            answer: 'IEnumerable is a pull-iterator over already-in-memory data; the chain stores delegates. IQueryable carries an expression tree and an IQueryProvider; the chain stores the query as data that a provider can translate (SQL, OData) before execution. Chaining an IEnumerable after IQueryable switches to LINQ-to-Objects and silently moves filtering into memory.',
            explanation: 'The distinction has real production consequences.',
            testing: 'Do they understand the type system is doing the semantic work?',
            commonWrong: 'Treating them as interchangeable in EF Core queries.',
          },
          {
            kind: 'concept',
            question: 'How does an extension method differ from instance methods at the IL/JIT level?',
            answer: 'It is a static call with the receiver as first argument; no vtable, no polymorphism — extension methods bind at compile time to the static type. They are resolved by namespace, cannot override, and can extend interfaces/sealed types alike. This is why LINQ methods are non-virtual static calls — cheap dispatch.',
            explanation: 'The internals of the sugar.',
            testing: 'Deep understanding of how syntax maps to IL.',
            commonWrong: 'Thinking extension methods are virtual or can be overridden.',
          },
          {
            kind: 'scenario',
            question: 'Your API uses `db.Orders.Where(x => IsVip(x))` and crashes on some requests with "could not be translated". What do you change?',
            answer: 'Push IsVip logic into the expression being translated: either inline its boolean condition, or map to a SQL-computable predicate, or compute VIP flags into a column/table and join, or fetch a narrow set then filter in memory (with a hard cap). Avoid falling back to full-table in-memory filtering.',
            explanation: 'Real-world EF Core translation error.',
            testing: 'Practical LINQ-to-Entities debugging.',
            commonWrong: 'Wrapping with `.ToList()` and calling it "fixed" — O(table) memory and latency.',
          },
          {
            kind: 'scenario',
            question: 'A background job builds a LINQ query over a DbContext, stores it in a field, and later enumerates it. Intermittent ObjectDisposedException. Why?',
            answer: 'The DbContext was disposed between build and enumeration; deferred execution keeps a reference to the connection. Materialise (ToList/Async) inside the using scope, or restructure so the query is executed within theDbContext lifetime and the result, not the query, is stored.',
            explanation: 'Deferred execution against scoped resources.',
            testing: 'Connecting deferred execution to resource lifetimes.',
            commonWrong: 'Trying to "clone" the query or hold the DbContext open with singleton lifetime.',
          },
          {
            kind: 'followup',
            question: 'When would you reach for `System.Linq.Expressions` and build an expression tree manually?',
            answer: 'When filters/dynamic projection must be composable at runtime for EF or OData (e.g. a generic search endpoint accepting arbitrary predicates from the client) — you build parameterised expression trees so the provider can still translate, instead of switching to in-memory filtering.',
            explanation: 'Follow-up drill on advanced LINQ use.',
            testing: 'Whether they see expression trees as a tool, not just an implementation detail.',
            commonWrong: 'Not realising in-memory filtering changes security/perf characteristics.',
          },
        ],
        sources: [
          { label: 'LINQ overview — C# docs', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/linq/' },
          { label: 'Deferred execution example', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/linq/deferred-execution-example' },
          { label: 'Standard query operators', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/linq/standard-query-operators/' },
        ],
      },
      {
        id: 'dotnet-delegates-events',
        title: 'Delegates, Events & Nullability',
        priority: 'good',
        minutes: 12,
        summary:
          'Delegates are type-safe method references that multicast via invocation lists; events are the encapsulated publish step over them. Nullable reference types turn silent nulls into compile-time promises — both are contracts you can break at runtime if you ignore them.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A delegate is a phone contact list — one entry can point at many people; invoking it rings them all in order and you get back only the last one’s answer. An event is a radio broadcast: subscribers tune in, but only the station (publisher) is allowed to change the antenna or kick someone off the list.',
              },
              {
                type: 'p',
                text: 'A **delegate** is a type-safe method pointer (`Action`, `Func<T,TR>`, custom delegates). `+`/`-` combine/decombine them into **invocation lists**. An **event** is a delegate plus encapsulation: subscribers can `+=`/`-=` but only the declaring class can invoke or null it. Nullability (NRT) marks reference types as non-nullable by default in modern projects, with `#nullable enable` flow analysis and `string?`, `T?` for structs meaning `Nullable<T>`.',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Delegates & events
public sealed class PriceTicker
{
    public event Action<Price>? Changed;   // publisher-only invocation
    public void OnPrice(decimal p)
    {
        Changed?.Invoke(p);                // ?: guards the zero-subscriber case
    }
}
var t = new PriceTicker();
t.Changed += p => Console.WriteLine(p);   // subscriber-only mutation
t.Changed -= null;                        // no-op — no exception

// Nullable reference types
string name = null;         // warning under #nullable enable
string? maybe = null;       // allowed
_ = maybe!.Length;          // ! = "I promise, compiler, don't warn" — a runtime bet
_ = maybe?.Length ?? 0;     // null-conditional + default`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Event handler leak',
                text: 'A long-lived publisher holding a reference to a short-lived subscriber prevents GC of that subscriber — the classic WPF/service memory leak. In DI scopes, a scoped service subscribing to a singleton event keeps the whole scope alive. Unsubscribe in Dispose, or use weak events / IObservable.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Behind a delegate invocation',
                steps: [
                  { title: 'Object allocation', detail: 'A delegate instance holds a target object + a method pointer; lambdas with no captured variables are cached statics, so no allocation. Captured locals force a closure class instance.' },
                  { title: 'Multicast combine', detail: '`+=` on a non-null delegate builds a `MulticastDelegate` with an invocation list; `-=` matches by target+method and removes the first match. Removal is by-tail, not head.' },
                  { title: 'Invoke', detail: 'Each entry in the invocation list is called in order; exceptions unroll the whole chain — a throwing first handler means the second never runs.' },
                  { title: 'Event accessors', detail: 'Compilers rewrite `event X` into a private backing field plus `add_X`/`remove_X` accessors. Custom accessors allow thread-safe interlocked add/remove patterns.' },
                  { title: 'Nullability', detail: 'NRT is metadata-only: attributes + nullable annotations in the IL. The JIT does not enforce it — `Nullable<T>` is a real struct wrapper, but `string?` is purely a compile-time contract; JSON/deserialisation can still hand you nulls.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Invocation list internals and thread-safety
var handler = SomeEvent;
handler?.Invoke(this, e);   // snapshot pattern: thread-safe copy of the current list

// Custom accessors (rare, but shows what events really are)
private Action<string>? _onLog;
public event Action<string> OnLog
{
    add => _onLog += value;   // production: Interlocked or lock for correctness
    remove => _onLog -= value;
}`,
              },
              {
                type: 'qa',
                question: 'If two subscribers throw, does the second run?',
                answer: 'No — the first exception propagates and aborts the multicast chain. If subscribers must all run, invoke them individually in a loop with try/catch, or move to IObservable/async event patterns with explicit error handling.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'Domain events in a DDD-ish service are typically not C# events at all — they are `INotification`s dispatched by MediatR or a simple in-process dispatcher, because C# events give the publisher no control over ordering, errors, or async handlers. NRT, however, is everywhere: modern ASP.NET Core templates ship with `<Nullable>enable</Nullable>`, and JSON bindings can still produce runtime nulls for missing properties — so `required` members and null-validation on deserialize are the actual guard.',
              },
              {
                type: 'qa',
                question: 'Why do we use `+=` for events with Action but not `=`?',
                answer: '`=` would clobber other subscribers and break encapsulation — outside the declaring class the compiler forbids direct assignment on an event. `+=` expresses "add me to the list" and maps to the add_X accessor.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Delegate = type-safe method reference (Action/Func).',
                'Multicast = combined invocation list, invoked in order.',
                'Event = encapsulated delegate: subscribers +=, only publisher invokes.',
                'NRT (nullable reference type) = compile-time nullability contract via metadata annotations.',
                'Closure = compiler-generated class capturing local variables referenced by a lambda.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Delegates are invocation lists — invoked in order, aborted by the first throw.',
          'Events are publisher-controlled: only the declaring class invokes or nulls.',
          'Lambdas alloc when they capture; static lambdas are cached and free.',
          'Event handler leaks are the standard pattern bug in DI-heavy apps.',
          'NRT is compile-time only — never confuse it with runtime null validation.',
        ],
        terminology: [
          { term: 'Invocation list', def: 'Ordered handlers a multicast delegate calls' },
          { term: 'Closure', def: 'Compiler class capturing variables a lambda references' },
          { term: 'NRT', def: 'Nullable reference types — compile-time annotation for null flow' },
          { term: 'Weak event', def: 'Subscription pattern avoiding publisher-holds-subscriber leaks' },
        ],
        mentalModel:
          'Delegate = contact list (many rings in sequence, last voice heard); event = broadcaster with a controlled antenna; NRT = a promise checked before the call, not during it.',
        thirtySecondAnswer:
          'A delegate is a type-safe function reference — Action/Func are the everyday shapes — and multicast delegates keep an invocation list invoked in order; events are just delegates with encapsulation, so only the publisher can invoke or null them. Lambdas allocate when they capture (closure class) and are free when static. Nullable reference types add a compile-time flow-analysis contract — `string?`, `?.`, `??`, `!` — but the JIT still lets you pass nulls at runtime, so validation at trust boundaries is not optional.',
        interview: [
          {
            kind: 'concept',
            question: 'What does `event` add over a plain public delegate field?',
            answer: 'Encapsulation: only the declaring class may invoke or assign; outsiders may only `+=`/`-=`. Custom add/remove accessors allow interlocked thread-safety, and the compiler enforces this at compile time.',
            explanation: 'Core language knowledge.',
            testing: 'Do they see events as a safety mechanism, not sugar?',
            commonWrong: 'Saying they are identical; or that events require `EventHandler<EventArgs>` only.',
          },
          {
            kind: 'concept',
            question: 'When do lambdas allocate memory and when do they not?',
            answer: 'Lambda with no captures: compiler caches a static instance, no allocation per invocation. Lambda capturing a local/param: a closure object is allocated per enclosing scope; captures force heap lifetime. Async lambdas also get state-machine allocations on suspension.',
            explanation: 'Perf reasoning about allocations.',
            testing: 'Whether they see allocation cost as a real thing.',
            commonWrong: 'Assuming all lambdas allocate per call.',
          },
          {
            kind: 'concept',
            question: 'What is nullable reference types actually doing at runtime?',
            answer: 'Nothing — annotations live in metadata. The compiler uses flow analysis to warn; `Nullable<T>` is a struct wrapper for value types. Runtime nullability is still enforced by explicit checks and deserialisers can produce nulls regardless of the annotations.',
            explanation: 'Common senior misconception.',
            testing: 'Precision about compile vs runtime guarantees.',
            commonWrong: 'Believing `string` can never be null with NRT on.',
          },
          {
            kind: 'scenario',
            question: 'A scoped service subscribes to an event on a singleton. What is the impact, and what do you change?',
            answer: 'Singleton keeps a reference into the scope — the scoped dependency tree stays alive, causing cross-request state bleed and a memory leak. Move the subscription into a hosted singleton consumer, use an in-memory bus with weak references, or unsubscribe on Dispose.',
            explanation: 'Classic DI + event leak.',
            testing: 'Whether they diagnose lifetimes and leaks together.',
            commonWrong: 'Fixing it by making the subscriber a singleton without thinking about shared state.',
          },
          {
            kind: 'scenario',
            question: 'You get runtime ArgumentNullException on a parameter declared `string`. Nullable is enabled. How is that possible?',
            answer: 'Annotations are not runtime checks — JSON deserialisation, legacy code, dynamic dispatch, or a caller from a non-nullable-aware assembly can pass null. Add explicit guards (`ArgumentNullException.ThrowIfNull`), turn on `TreatWarningsAsErrors` for CS8600s to catch them at compile time where possible.',
            explanation: 'The mismatch between compiler and runtime guarantees.',
            testing: 'Do they know where NRT stops providing safety?',
            commonWrong: 'Assuming NRT prevents runtime nulls.',
          },
          {
            kind: 'followup',
            question: 'Why do modern codebases reach for `EventHandler<T>` less often and use in-process buses instead?',
            answer: 'Events give no ordering guarantees, cannot handle async subscribers, and exceptions in one subscriber abort the rest. In-process buses like MediatR offer DI-based resolution, pipelines ( behaviours), async handling, and per-handler try/catch; observables offer composition.',
            explanation: 'Follow-up on design patterns for events.',
            testing: 'Whether they see the pattern beyond the language keyword.',
            commonWrong: 'Not knowing events lack ordering and error isolation.',
          },
        ],
        sources: [
          { label: 'Delegates — C# docs', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/reference-types' },
          { label: 'Events guide', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/programming-guide/events/' },
          { label: 'Nullable reference types', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/nullable-references' },
        ],
      },
      {
        id: 'dotnet-records-immutability',
        title: 'Records & Exceptions',
        priority: 'good',
        minutes: 12,
        summary:
          'Records are compiler-generated value-shaped reference or struct types — equality by value, `with` non-destructive mutation, ideal for DTOs — while exceptions follow the standard .NET pattern: derive, catch-most-specific-first, no control flow, no swallowed details.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A record is a filled-in form you photocopy: two forms with the same ink are "the same form". `with` is filling out a new form based on the old one with two boxes changed — never scribbling on the original. An exception is an alarm: derive your alarm from the standard rail so it carries a code and message the system already understands.',
              },
              {
                type: 'p',
                text: 'A **record** (`record class` default, `record struct` for value type) generates immutable-ish properties, value equality, a friendly ToString, Deconstruct, and `with` expressions. A **record class** still lives on the heap with reference semantics for storage; a `readonly record struct` is a stack-friendly immutable value. **Exceptions** — derive from `Exception`, catch specific-first, use `when` filters, never use exceptions for control flow, and prefer specific throws (`ArgumentNullException.ThrowIfNull`).',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Record — value semantics without ceremony
public record OrderLine(string Sku, int Qty, decimal UnitPrice)
{
    public decimal Total => Qty * UnitPrice;
}
var a = new OrderLine("SKU1", 2, 10m);
var b = a with { Qty = 5 };       // b is a new record; a unchanged; b.Total = 50
Console.WriteLine(a == b);        // false (value equality uses all fields)
var c = new OrderLine("SKU1", 5, 10m);
Console.WriteLine(b == c);        // true — same field values

// Record struct for hot small data
public readonly record struct Price(decimal Value) { }

// Modern exception idioms
public async Task<Order> LoadAsync(Guid id)
{
    ArgumentException.ThrowIfNullOrWhiteSpace(id.ToString());
    var order = await _db.Orders.FindAsync(id) ?? throw new OrderNotFoundException(id);
    return order;
}`,
              },
              {
                type: 'table',
                headers: ['Feature', 'class', 'record class', 'record struct'],
                rows: [
                  ['Equality default', 'reference identity', 'all field values', 'all field values'],
                  ['Storage', 'heap, per-object', 'heap, per-object', 'inline/stack, no object header'],
                  ['`with`', 'no', 'yes (clone + mutate)', 'yes'],
                  ['Mutation', 'yes', 'yes unless init-only props', 'avoid (defensive copies)'],
                  ['Best for', 'entities with identity', 'DTOs, messages, snapshots', 'small immutable values'],
                ],
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'What the compiler emits for a positional record',
                steps: [
                  { title: 'Init-only properties', detail: 'Each positional parameter becomes an init-only auto-property — settable only during object initialisation, enforced by modreq in metadata, not at runtime.' },
                  { title: 'Equality members', detail: 'Generates Equals(object), Equals(T), IEquatable<T>, GetHashCode and ==/!= operators, comparing EqualityContract + each field.' },
                  { title: 'Deconstruct & ToString', detail: 'Emits a Deconstruct for each positional parameter and a printed-form ToString listing property names and values.' },
                  { title: 'Clone for `with`', detail: 'The compiler calls a protected copy constructor; the `with` expression clones then sets the listed properties — not a field-by-field rewrite of the original.' },
                  { title: 'Exception pattern', detail: 'The BCL pattern is a public constructor + serialisation-friendly props; catch blocks evaluate filters (`when`) before entering, so an unmatched filter keeps the exception pending for an outer handler.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Exception filter — stays pending when the filter is false
try { await ProcessAsync(); }
catch (HttpRequestException ex) when (ex.StatusCode is HttpStatusCode.TooManyRequests)
{ /* retry */ }

// Avoid the "throw to control flow" antipattern
decimal ParseOr(string s) =>
    decimal.TryParse(s, out var v) ? v : throw new FormatException($"bad decimal: {s}");`,
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'DTOs, request/response models and messages are the natural record habitat: `record CreateUserCommand(string Email, string Name);` for MediatR commands, `record ApiError(int Code, string Message);` for ProblemDetails payloads, and `readonly record struct Money(decimal Amount, string Currency)` for value objects. Exceptions: map domain failures to HTTP ProblemDetails with one middleware in ASP.NET Core (IExceptionHandler in .NET 8+) instead of scattering try/catch per endpoint.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Record = compiler-generated value-semantic type (class or struct).',
                '`with` expression = non-destructive clone + mutation.',
                'Init-only property = settable only during initialisation.',
                'Exception filter = `when` clause deciding whether the catch applies.',
                'IExceptionHandler = ASP.NET Core 8+ global exception handling abstraction.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Records give value equality, ToString, Deconstruct and `with` for free.',
          'record class is still a heap object; readonly record struct avoids the heap.',
          'Init-only properties are enforced at compile time, not runtime.',
          'Throw exceptions as a contract, catch specific-first, never as control flow.',
          'Prefer a central exception handler (IExceptionHandler) over scattered try/catch per endpoint.',
        ],
        terminology: [
          { term: 'Record', def: 'Compiler-generated value-semantic type with immutable flavour' },
          { term: 'Exception filter', def: '`when` clause gating catch application' },
          { term: 'Init-only', def: 'Property assignable only during object initialisation' },
        ],
        mentalModel:
          'Records are photocopied forms — equality is ink, `with` is a new form. Exceptions are alarms on a standard rail, not a switch statement.',
        thirtySecondAnswer:
          'Records are compiler-generated types built for value semantics: positional or init-only properties, generated Equals/GetHashCode/==, a friendly ToString, Deconstruct, and non-destructive mutation with `with`. A record class still lives on the heap and is ideal for DTOs and messages; a readonly record struct is the small-value version with no allocation. Exceptions: derive from a meaningful type, throw early with specific args validation, catch specific-first with `when` filters, and keep one global handler (IExceptionHandler in ASP.NET Core 8+) instead of scattering try/catch.',
        interview: [
          {
            kind: 'concept',
            question: 'Difference between record class and record struct, and when each fits?',
            answer: 'record class: heap-allocated, reference semantics, generated value equality — best for DTOs, messages, snapshots where sharing identity is fine. record struct (esp. readonly): stack/inline allocation, no header, copies by value — best for small immutable values like money, coordinates.',
            explanation: 'Modern C# idioms.',
            testing: 'Whether they know `record` does not imply value semantics of storage.',
            commonWrong: 'Thinking record class is a value type.',
          },
          {
            kind: 'concept',
            question: 'What does `with` actually do and what does that imply for performance?',
            answer: 'Calls the protected copy constructor (a clone) then applies the listed properties — so the cost is proportional to the record size. For record structs it is a struct copy; for records with many fields it can be expensive if used in tight loops.',
            explanation: 'Non-destructive mutation mechanics.',
            testing: 'Whether they understand the mechanism behind the sugar.',
            commonWrong: 'Thinking `with` mutates the original.',
          },
          {
            kind: 'concept',
            question: 'What are exception filters for, and why use them over catching then rethrowing?',
            answer: '`when` filters leave the exception intact (stack preserved, no rethrow cost) if the filter fails, allowing the next handler up the stack to apply. Catch-and-rethrow loses the original stack (unless `throw;`) and adds noise.',
            explanation: 'Exception-flow nuance.',
            testing: 'Whether they know the runtime nuance of filters.',
            commonWrong: 'Using catch/rethrow with `throw ex;` losing the stack.',
          },
          {
            kind: 'scenario',
            question: 'An endpoint returns 500 with an empty stack trace for a specific failure. What happened and what do you do?',
            answer: 'Likely a rethrow with `throw ex;` (stack reset) or a swallowed inner exception. Use `throw;` to preserve, log the full exception with inner chain, and register an IExceptionHandler / ProblemDetails mapping so failures become structured 4xx/5xx responses.',
            explanation: 'Real exception debugging.',
            testing: 'Stack-preservation knowledge.',
            commonWrong: 'Adding blanket try/catch to hide the real cause.',
          },
          {
            kind: 'scenario',
            question: 'Records are used for request DTOs in a validation-heavy API. What pitfall do you watch for?',
            answer:
              'Records generate value equality across all fields but do not enforce validation — you still need DataAnnotations/FluentValidation or a required-props pattern (`required` keyword ensures init sets them); JSON deserialisation can still create instances with missing values unless validation runs after binding.',
            explanation: 'Records are a convenience, not validation.',
            testing: 'Knowing record limitations in real pipelines.',
            commonWrong: 'Assuming a positional record prevents nulls or missing fields.',
          },
          {
            kind: 'followup',
            question: 'Why do functional-leaning .NET teams prefer records over classes for domain values?',
            answer: 'Value semantics model domain equivalence, `with` gives non-destructive updates, init-only ensures immutability, and equality is safe in dictionaries/sets. It also plays well with pattern matching, switch expressions, and CQRS-style immutable command/result flow.',
            explanation: 'Deeper design reasoning.',
            testing: 'Whether they see records as a design principle, not syntax.',
            commonWrong: 'Answering "because it is shorter".',
          },
        ],
        sources: [
          { label: 'Records — C# docs', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/types/records' },
          { label: 'Exceptions and exception handling', url: 'https://learn.microsoft.com/en-us/dotnet/standard/exceptions/' },
          { label: 'IExceptionHandler (ASP.NET Core 8+)', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m2',
    title: 'Runtime & Memory',
    blurb: 'IL, JIT, GC generations, stack vs heap and disposal — what is actually happening between your C# and the metal.',
    lessons: [
      {
        id: 'dotnet-clr-jit',
        title: 'CLR, IL & the JIT',
        priority: 'good',
        minutes: 12,
        summary:
          'C# compiles to IL inside a portable assembly; at first call the JIT translates IL to machine code per method, caches it, and can tier up to optimised code. Knowing that boundary explains why generics, sealed classes and hot/cold paths behave the way they do.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'IL is sheet music: one notation any .NET language can write and any CLR implementation can read. The JIT is a live pianist who plays each page the first time you ask, keeps that exact performance in memory, and for pages you ask for repeatedly starts improvising harder, faster arrangements tuned to the room (the actual CPU).',
              },
              {
                type: 'p',
                text: 'The C# compiler (Roslyn) produces **IL** stored in a portable executable (assembly) with metadata. The **CLR** loads it, verifies it and, per method, the **JIT compiler** emits native code — cached for the process lifetime. Since .NET 6 the JIT is **tiered**: tier 0 emits fast minimal code with instrumentation, tier 1 recompiles hot methods with full optimisation (inlining, devirtualisation, loop hoisting). R2R/AOT (`PublishAot`, native AOT in .NET 8) pre-compiles ahead of time, trading startup time and deploy size for some dynamic features.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'From source to execution',
                steps: [
                  { title: 'Roslyn compiles', detail: 'C# → CIL (IL) + metadata in a DLL/EXE PE format. IL is stack-based, verifiably type-safe, has no machine-specific encoding.' },
                  { title: 'CLR loader', detail: 'Loads the assembly, builds method tables, lays out types, resolves references lazily.' },
                  { title: 'Tier 0 JIT', detail: 'On first call, minimal quick code with instrumentation counters; stubs patched in per callsite.' },
                  { title: 'Tier 1', detail: 'Hot counters trigger recompilation with optimisations — inlining, devirtualisation, bounds-check elimination, vectorisation. Cold methods may never tier up; that is fine.' },
                  { title: 'Native AOT path', detail: 'PublishAot compiles to a native binary at build time; no JIT at runtime, much smaller/faster startup, but reflection usage must be AOT-friendly (no dynamic code emission).' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'One method call end-to-end',
                props: {
                  steps: [
                    { node: 'C# source', packet: 'compile', narration: 'Roslyn emits IL + metadata', detail: 'Language-specific syntax is gone; all .NET languages converge to IL.' },
                    { node: 'assembly on disk', packet: 'load', narration: 'CLR loads the PE and builds type layout', detail: 'Method table, sync blocks, interfaces resolved lazily.' },
                    { node: 'first call', packet: 'tier-0 JIT', narration: 'Quick, instrumented native code is emitted', detail: 'Cheap to produce; counts invocations to find hot paths.' },
                    { node: 'hot method', packet: 'tier-1 recompile', narration: 'Optimised code replaces it', detail: 'Inlining, devirtualisation, loop opts. This is why microbenchmarks need warm-up.' },
                    { node: 'JIT cache', narration: 'Native code kept for process lifetime', detail: 'Not persisted — every process re-JITs unless you ship ReadyToRun/native AOT images.' },
                  ],
                },
              },
              {
                type: 'qa',
                question: 'Why does `sealed` sometimes speed up hot paths?',
                answer: 'It lets the JIT devirtualise calls whose target can be proven — replacing an indirect vtable/interface dispatch with a direct, inlinable call, which unlocks further optimisations.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'IL/CIL = common intermediate language, stack-based, language-neutral.',
                'CLR = Common Language Runtime: loader, JIT, GC, type system, security model.',
                'Tiered compilation = cheap tier-0 code, optimising tier-1 recompile for hot methods.',
                'ReadyToRun / Native AOT = ahead-of-time compilation options for startup-sensitive apps.',
                'Method table = per-type runtime structure holding vtable slots and layout.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Assembly = IL + metadata; the CLR is a loader + JIT + GC + type system.',
          'JIT compiles per-method, caches per-process, tiers up hot code.',
          'Reflection is runtime metadata surgery — powerful but slower and AOT-hostile.',
          'sealed / concrete code opens devirtualisation — a real JIT lever.',
          'Native AOT trades dynamic features for startup and size.',
        ],
        terminology: [
          { term: 'IL', def: 'Common intermediate language emitted by the C# compiler' },
          { term: 'JIT', def: 'Translates IL to native code per method at first use' },
          { term: 'Tiered compilation', def: 'Two-tier JIT: quick tier-0, optimising tier-1' },
          { term: 'Native AOT', def: 'Publish to a self-contained native binary (no JIT at runtime)' },
        ],
        mentalModel:
          'Assembly = sheet music, CLR = the orchestra, JIT = the pianist playing each page on first request and re-arranging the popular ones.',
        thirtySecondAnswer:
          'Roslyn compiles C# to IL stored in an assembly. The CLR loads it, and per method the JIT emits native code on first call — tiered compilation makes that first pass cheap and instrumented, recompiling hot methods at tier 1 with inlining and devirtualisation. Reflection and `dynamic` live on top of the loader/JIT machinery at a cost. ReadyToRun or Native AOT can pre-compile for startup-sensitive services, at the cost of dynamic features.',
        interview: [
          {
            kind: 'concept',
            question: 'What exactly happens between building your app and your first HTTP request being served?',
            answer: 'Assembly load, type layout, Kestrel socket binding, then JIT-on-demand per method path hit; tier-1 optimisations arrive shortly afterwards. Understanding this is why cold-start behaviour differs from steady-state and why AOT/R2R helps serverless-style workloads.',
            explanation: 'Warms up the runtime story.',
            testing: 'Whether they understand the load/JIT timeline.',
            commonWrong: 'Assuming the app is fully natively compiled at build time.',
          },
          {
            kind: 'concept',
            question: 'Is IL the same as bytecode? Why does it matter?',
            answer: 'Both are intermediate representations, but .NET IL is designed for JIT/AOT execution with a strong type system, while JVM bytecode targets the JVM. The practical consequence in .NET: reified generics, real value types in IL, and cross-language interoperability through the shared type system.',
            explanation: 'Precision about runtime models.',
            testing: 'Whether they understand IL vs JVM bytecode and runtime behaviour.',
            commonWrong: 'Conflating .NET IL with Java bytecode semantics (e.g. assuming erased generics).',
          },
          {
            kind: 'concept',
            question: 'What is tiered compilation and why does it exist?',
            answer: 'Two tiers: tier 0 emits quick instrumented code to avoid startup lag; tier 1 recompiles hot counters with full optimisations. It reduces cold start cost for large apps while still achieving optimal steady-state throughput.',
            explanation: 'JIT internals.',
            testing: 'Knowing JIT has a schedule, not one cost.',
            commonWrong: 'Only knowing about "the JIT" as one step.',
          },
          {
            kind: 'scenario',
            question: 'A microservice deployed to containers has 800ms cold start. What levers do you consider?',
            answer: 'ReadyToRun or native AOT publish, trimming dead code, reducing assembly count, lazy loading of heavy services, pre-warming critical paths, and checking JIT tiering is not dominating (Profile-guided AOT exists). Measure with dotnet-counters before and after.',
            explanation: 'Applied runtime reasoning.',
            testing: 'Connecting JIT to real startup latency.',
            commonWrong: 'Jumping straight to "add caching" or ignoring the JIT model.',
          },
          {
            kind: 'scenario',
            question: 'Your hot method looks like it should be inlined by the JIT but is not. How do you check and what levers exist?',
            answer: 'Use `[MethodImpl(MethodImplOptions.AggressiveInlining)]` where justified, check tier-1 disassembly (Disasmo/Performance tools), avoid large methods that block inlining, keep virtual calls off the hot path via sealed/concrete code, and measure rather than guess.',
            explanation: 'Practical JIT tooling awareness.',
            testing: 'Whether they know JIT tooling exists.',
            commonWrong: 'Asserting inlining without measuring or tooling.',
          },
          {
            kind: 'followup',
            question: 'When would you choose native AOT over the regular JIT publish?',
            answer: 'Serverless-style, tiny cold start, container-size and memory-constrained scenarios, and CLI tools. You give up dynamic code emission (Expression.Compile, some reflection/JSON source-gen workarounds needed) and some library compatibility.',
            explanation: 'Trade-off reasoning around modern publish modes.',
            testing: 'Knowing AOT is a real, targeted tool rather than a universal upgrade.',
            commonWrong: 'Believing AOT is always faster end-to-end.',
          },
        ],
        sources: [
          { label: 'Managed execution process', url: 'https://learn.microsoft.com/en-us/dotnet/standard/managed-execution-process' },
          { label: 'Tiered compilation', url: 'https://learn.microsoft.com/en-us/dotnet/core/runtime-config/compilation' },
          { label: 'Native AOT deployment', url: 'https://learn.microsoft.com/en-us/dotnet/core/deploying/native-aot/' },
        ],
      },
      {
        id: 'dotnet-gc',
        title: 'Garbage Collection, Generations & the Heap',
        priority: 'must',
        minutes: 18,
        summary:
          'The GC is generational and mark-sweep-compact: gen0 for the young, short-lived objects that most allocations are, with compaction to fight fragmentation. Workstation vs Server GC is a latency-vs-throughput switch you choose at publish time. The stack is not free storage — it is a function call frame.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Think of a hotel restaurant: gen0 is the counter where plates are dropped off (most are cleared within seconds), gen1 is the kitchen holding area (survivors, checked periodically), gen2 is the long-term pantry (audited rarely and thoroughly). A LOH (large object heap) is the walk-in cold store — bulky items parked separately because moving them is expensive.',
              },
              {
                type: 'p',
                text: 'The CLR **GC** is generational, tracing and (mostly) compacting. Allocations are cheap pointer bumps in **gen0**; the vast majority of objects die there. Survivors are promoted. Gen2 collections are expensive and can include a **Large Object Heap** (≥85,000 bytes) sweep, which historically was not compacted (now can be). **Workstation GC** shares threads with your app and optimises latency; **Server GC** runs a heap per core with dedicated threads and optimises throughput. **Stack vs heap**: locals and value-type data on frames die by scope, not GC.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'A gen0 collection, step by step',
                steps: [
                  { title: 'Allocation budget hit', detail: 'The allocation pointer (bump allocator) hits the gen0 budget. This is where GC is invoked — allocation, not "a timer".' },
                  { title: 'Suspension', detail: 'Managed threads are suspended (Workstation: the GC thread does it; Server: one per heap). Unmanaged code holding a "preemptive" state keeps running.' },
                  { title: 'Mark', detail: 'Walk roots: statics, thread stacks, finalizer queue, GC handles. Trace references into the graph; mark reachables.' },
                  { title: 'Plan / sweep / compact', detail: 'Non-reachables become free; if fragmentation is high the GC compacts by sliding survivors together and patching references. Large objects go to LOH sweep instead.' },
                  { title: 'Promote & resume', detail: 'Survivors increment their generation; the allocation pointer resets; threads resume. The finalizer for unreachable-with-finalizer objects is queued separately (a second GC is needed to actually free them).' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Objects moving through generations',
                props: {
                  steps: [
                    { node: 'new Order()', packet: 'bump pointer', narration: 'Allocated in gen0', detail: 'Allocation is moving a pointer — extremely cheap until the budget triggers GC.' },
                    { node: 'gen0 survives GC', packet: 'promote', narration: 'Promoted to gen1', detail: 'A survivor is likely referenced by live code; cost of copying is small.' },
                    { node: 'gen1 survives GC', packet: 'promote', narration: 'Promoted to gen2', detail: 'Long-lived objects — app state, caches, singletons live here.' },
                    { node: 'gen2 collection', packet: 'full GC', narration: 'Gen2 collections are expensive and process-wide', detail: 'This is the pause that hurts in server apps; minimising long-lived allocations is the lever.' },
                  ],
                },
              },
              {
                type: 'table',
                headers: ['Aspect', 'Workstation GC', 'Server GC'],
                rows: [
                  ['Threads', 'Shares app threads (concurrent) or blocks', 'One dedicated thread per heap/core'],
                  ['Heaps', 'One', 'One per core (each with its own gen0/1/2)'],
                  ['Tuned for', 'Latency, single-app desktop/CI', 'Throughput, saturation workloads (server APIs)'],
                  ['Pausability', 'Longer single pause per GC', 'Shorter wall-clock, higher CPU and memory use'],
                  ['Where configured', 'csproj `ServerGarbageCollection` / runtimeconfig.json', 'Same flags; `.NET` 6+ also DATAS (Dynamic Adaptation To Application Sizes) for smaller footprint'],
                ],
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The three GC killers',
                text: '1) Mid-life crisis: an object promoted to gen2 unnecessarily (a cache with no eviction, a static list that grows). 2) LOH thrash: allocating large arrays/buffers repeatedly — reuse them via `ArrayPool<T>`. 3) Finalizers: every finalizable object takes two GCs, delays and adds finalizer-queue pressure — prefer SafeHandle or IDisposable.',
              },
              {
                type: 'qa',
                question: 'When does the GC run?',
                answer: 'On allocation pressure (budget exhausted on gen0/1/2), explicitly via GC.Collect (avoid in production), and on memory pressure it perceives from the OS. It does not run on a timer, and it does not run "when an object goes out of scope".',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A throughput-sensitive API is typically published with `<ServerGarbageCollection>true</ServerGarbageCollection>` and, on constrained containers, with `<TieredPgo>`, container memory limits understood (Server GC in a 2-core container means 2 heaps), and DATAS enabled when memory matters more than raw throughput (default in .NET 8 for Server GC). A JSON-heavy endpoint that serialised a 5 MB response per request saw gen2 spikes: the fix was streaming with `PipeWriter` and pooled buffers, not "tune GC".',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'vs JVM',
                text: 'Both are generational tracing collectors with an eden/survivor model. Java has many collector choices (G1 default, ZGC/Shenandoah for sub-millisecond pauses) configured at runtime; .NET offers Workstation/Server (+ DATAS) and is more "bump-allocator + small pause" oriented. .NET tends to have modest default pauses; JVM offers extreme customisation and mature throughput tooling. Neither has deterministic destruction for managed resources — hence IDisposable on both sides (try-with-resources vs using).',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Gen0/1/2 = young/intermediate/old generations, increasingly expensive to collect.',
                'LOH = Large Object Heap for objects ≥85,000 bytes, contiguous allocation.',
                'POH = Pinned Object Heap, .NET 5+, pre-pinned allocations for interop.',
                'Workstation vs Server GC = latency-tuned vs throughput-tuned collector modes.',
                'Finaliser = non-deterministic cleanup hook (`~Type()`) with a two-GC cost.',
                'ArrayPool / MemoryPool = reusable buffers that avoid repeated large allocations.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Allocation is a pointer bump in gen0; GC triggers on budget, not on a timer or a scope exit.',
          'Gen2 collections are the expensive full sweep — keep long-lived allocations lean.',
          'LOH objects (≥85k bytes) belong in ArrayPool/MemoryPool, not per-request allocations.',
          'Workstation GC trades CPU for latency; Server GC trades memory for throughput.',
          'Finalizers cost two collections; IDisposable + using is the deterministic story.',
        ],
        terminology: [
          { term: 'Generational GC', def: 'Collector dividing objects by age into gen0/1/2' },
          { term: 'LOH', def: 'Large Object Heap for ≥85 KB allocations' },
          { term: 'Server GC', def: 'Throughput-tuned mode, one heap per core' },
          { term: 'Finaliser', def: 'Non-deterministic cleanup hook, ~Type(), two-GC cost' },
          { term: 'DATAS', def: 'Dynamic adaptation of heap size to workload (.NET 8+)' },
        ],
        mentalModel:
          'Restaurant with a counter (gen0), kitchen (gen1), pantry (gen2) and a walk-in cold store (LOH); allocation drops plates at the counter, and only the pantry audit is expensive.',
        thirtySecondAnswer:
          'Allocation in .NET is a cheap pointer bump in gen0; when the allocation budget triggers, the GC marks, sweeps and often compacts, promoting survivors to gen1 and then gen2. Large objects (≥85KB) go to the LOH and should be pooled. Workstation GC is latency-tuned with one heap; Server GC is throughput-tuned with one heap per core, and DATAS adapts heap size in memory-constrained workloads. The practical rules: avoid mid-life promotions, use ArrayPool for large buffers, prefer IDisposable over finalizers, and pick GC mode at publish time based on latency vs throughput.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain generations in the .NET GC and why they exist.',
            answer: 'Because most objects die young: gen0 collects cheaply and often; survivors are promoted; gen2 scans the long-lived set rarely. Generational hypothesis keeps most work small. The LOH is a separate large-object region; gen0/1 collections are fast partial sweeps.',
            explanation: 'Canonical GC question.',
            testing: 'Do they know the generational hypothesis and promotion flow?',
            commonWrong: 'Saying the GC runs periodically scanning everything.',
          },
          {
            kind: 'concept',
            question: 'Workstation vs Server GC — what are you choosing, and for what workload?',
            answer: 'Workstation: one heap, GC threads share app threads, tuned for latency, lower memory — desktop and small services. Server: one heap per core with dedicated GC threads, tuned for throughput, higher CPU/memory — web APIs under load. Container memory limits interact poorly with naive Server GC; DATAS (default for Server GC in .NET 8) softens that.',
            explanation: 'Publish-time tuning decision.',
            testing: 'Whether they see GC mode as a design choice.',
            commonWrong: 'Thinking Server GC is always faster or free.',
          },
          {
            kind: 'concept',
            question: 'Stack vs heap in .NET — what actually goes where and what are the consequences?',
            answer: 'Method frames, locals and value-type payloads live on the stack where they are inline; class instances, arrays, boxed values and async state machines on the heap. Stack is scope-die, no GC involvement; heap is lifetime-by-reachability. Boxing moves a struct copy to the heap and costs an allocation that the GC must later collect.',
            explanation: 'Foundational memory model.',
            testing: 'Correctness of the memory model.',
            commonWrong: 'Believing all value types always live on the stack.',
          },
          {
            kind: 'scenario',
            question: 'Service handles image payloads (3–10 MB). Gen2 spikes and latency tails correlate with that endpoint. Fix?',
            answer: 'Pool buffers with ArrayPool/MemoryPool, stream with PipeWriter rather than materialising, avoid LOH churn and LOH fragmentation, enable LOH compaction only if justified, and check that JSON serialisation is not materialising the whole object graph. Measure with dotnet-counters / GC metrics.',
            explanation: 'LOH pressure scenarios.',
            testing: 'Whether they reach for buffers/streaming vs tweaking GC.',
            commonWrong: 'Tuning Server GC without addressing allocation pattern.',
          },
          {
            kind: 'scenario',
            question: 'Your container gets OOM-killed despite normal Gen0 rate. What could be going on?',
            answer: 'Server GC in a memory-limited container: multiple heaps and DATAS/memory limits interplay; large caches or static collections in gen2; unmanaged/native memory leaks invisible to GC metrics (native allocations, large pooled buffers retained); finalizer backlog. Diagnose with GC.GetTotalMemory(false), native profilers, and runtimeconfig for GC heap hard limits (`System.GC.HeapHardLimit`).',
            explanation: 'Debugging memory in production.',
            testing: 'Real operational depth, not textbook answers.',
            commonWrong: 'Only looking at managed heap counters; native + container cgroup memory are also real memory.',
          },
          {
            kind: 'followup',
            question: 'How do you decide between adding `.AsNoTracking()` vs enabling GC tuning when latency correlates with the DB call?',
            answer: 'Measure first: the two rarely conflate — GC spikes come from allocation volume in the endpoint, not DB latency. If the endpoint materialises thousands of tracked entities, AsNoTracking reduces allocations (GC pressure) and CPU. If GC is healthy and the pause is IO-bound, tuning GC is a red herring. Use GC metrics and per-stage timings before choosing.',
            explanation: 'Bridging EF Core and GC diagnostics.',
            testing: 'Whether they reason from evidence rather than pattern-match.',
            commonWrong: 'Assuming GC pressure and DB latency are the same problem.',
          },
        ],
        sources: [
          { label: 'Fundamentals of garbage collection', url: 'https://learn.microsoft.com/en-us/dotnet/standard/garbage-collection/fundamentals' },
          { label: 'Large object heap', url: 'https://learn.microsoft.com/en-us/dotnet/standard/garbage-collection/large-object-heap' },
          { label: 'Server vs workstation GC', url: 'https://learn.microsoft.com/en-us/dotnet/standard/garbage-collection/workstation-server-gc' },
        ],
      },
      {
        id: 'dotnet-idisposable',
        title: 'IDisposable, using Patterns & Strings',
        priority: 'good',
        minutes: 11,
        summary:
          'IDisposable is the deterministic sibling of GC: it releases sockets, files, transactions and native memory that the GC cannot know about. `using`, `await using`, IAsyncDisposable and ownership rules make it safe; string interning explains why identical literals share space.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'The GC is a cleaning crew that checks rooms only when it is ready. IDisposable is you handing back the room key on checkout — the pool, the file, the socket — so others can use it now, not whenever the crew happens to sweep. `using` is a hotel rule that the front desk always calls checkout for you, even if the fire alarm (exception) goes off.',
              },
              {
                type: 'p',
                text: '`IDisposable`/`IAsyncDisposable` mark types with explicit cleanup the GC does not understand — DB connections, streams, transactions, native handles, `CancellationTokenSource`, `SemaphoreSlim` waiters. `using` compiles to try/finally calling Dispose on normal and exceptional exit. **String interning**: identical literal strings share one heap instance (interned at compile time); runtime-built strings are not interned unless you ask (`string.Intern`).',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Basic
using (var conn = new SqlConnection(cs)) { ... }   // try/finally with Dispose
await using (var stream = File.OpenWrite(p)) { ... } // IAsyncDisposable

// .NET 8 style — scoped disposal
await using var scope = _factory.CreateAsyncScope();
var svc = scope.ServiceProvider.GetRequiredService<OrderService>();

// Ownership matters (the classic bug)
public sealed class DbExecutor(SqlConnection conn) : IDisposable
{
    public void Dispose() => conn.Dispose();  // WRONG if conn was injected — someone else owns it
}
// Fix: either accept a factory, or don't dispose injected dependencies (owner disposes).`,
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'What `using` compiles to',
                steps: [
                  { title: 'Try block', detail: 'Body wrapped in try.' },
                  { title: 'Finally', detail: 'finally calls Dispose (non-async) or awaits DisposeAsync when the type implements IAsyncDisposable.' },
                  { title: 'Null check', detail: 'Compiler emits a null-safe dispose call; struct disposables are constrained differently and may be inlined.' },
                  { title: 'Finaliser safety net', detail: 'A type with both should set `_disposed = true` and suppress the finaliser; otherwise finalisation runs and can resurrect semantics you did not intend.' },
                ],
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Should this be disposed?',
                props: {
                  options: ['Dispose it here', 'Rely on owner/DI to dispose', 'Neither — GC handles it', 'DisposeAsync + return buffered resources'],
                  scenarios: [
                    { scenario: 'You `new` a MemoryStream in a method and stop using it at the end.', correct: 2, explanation: 'MemoryStream holds only managed memory — Dispose is a no-op semantically; the GC owns its lifetime. Disposing would not hurt, but it is not required.', wrong: { 0: 'Disposing a MemoryStream is legal but adds noise; it manages no unmanaged resource.', 1: 'Nothing owns it but you; the GC really does handle it.', 3: 'It is not IAsyncDisposable and has no buffered resource to release.' } },
                    { scenario: 'You open a `SqlConnection` inside an endpoint and return before a finally runs because an exception throws.', correct: 0, explanation: '`using` compiles to try/finally, so Dispose still runs on the exceptional path — deterministic cleanup is exactly what IDisposable provides.', wrong: { 1: 'The connection was created by this scope; Dapper/EF connection pooling releases the underlying pooled connection but the wrapper still must be closed/disposed.', 2: 'Native socket handles do not wait for the GC — leaking until finalisation is nondeterministic.', 3: 'DbConnection implements IAsyncDisposable only via DbConnection subclasses in some providers; the standard pattern is `using` (sync or async).' } },
                    { scenario: 'A scoped EF `DbContext` is injected into a singleton hosted service via constructor.', correct: 3, explanation: 'Wrong to dispose: DI owns it. But the bigger error is the lifetime mismatch — the correct fix is `IServiceScopeFactory.CreateScope()` inside the hosted service, which you then await/dispose using the IAsyncDisposable scope.', wrong: { 0: 'DI-created objects are not yours to dispose; disposing a shared scoped instance corrupts other consumers.', 1: 'Leaving it to DI here is exactly the bug (a scoped instance injected into a singleton is captured).', 2: 'It holds a connection pool reference; relying on GC will leak connections when under load.' } },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// String interning in practice
string a = "hello";            // interned literal
string b = "hel" + "lo";       // constant-folded at compile time → same reference
string c = Console.ReadLine()!;// runtime-built, NOT interned
string d = string.Intern(c);   // opt-in interning (be careful — interns never free)
Console.WriteLine(ReferenceEquals(a, b));  // True
Console.WriteLine(ReferenceEquals(a, c));  // False`,
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'In a service, disposal rules are: the DI container disposes what it created (IDisposable singletons and scoped instances disposed when scope ends) — so do not double-dispose what you did not create. Hosted services implement both IHostedService and IDisposable when they own resources. `CancellationTokenSource` with timers/linked tokens and `Task.Delay`+CTS are common leak sources in background workers. Strings: use `string.Create` for hot building, `StringBuilder` for loops, avoid `+` in high-volume paths.',
              },
              {
                type: 'qa',
                question: 'If someone forgets to Dispose, does the GC save them?',
                answer: 'Only partially: memory eventually returns, but unmanaged/native handles (sockets, file locks, transactions) may leak until the finaliser thread eventually runs — and types without finalisers never release them deterministically. Connection pools mask the worst, but transaction semantics and locks do not recover.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'IDisposable = deterministic cleanup contract for unmanaged resources.',
                'IAsyncDisposable = awaitable disposal for network/file-bound close operations.',
                'Ownership = who created the resource is who disposes it.',
                'Interned string = shared heap instance for identical literals.',
                'SafeHandle = base wrapper for OS handles that manages native release.',
              ] },
            ],
          },
        ],
        takeaways: [
          'IDisposable is about non-memory resources: sockets, files, transactions, handles.',
          '`using` is try/finally — it disposes on exceptions too, not just happy paths.',
          'Do not dispose what DI injected — the container is the owner.',
          'Async I/O types implement IAsyncDisposable; `await using` avoids blocking disposal.',
          'Interned literals share one instance; runtime strings do not unless explicitly interned.',
        ],
        terminology: [
          { term: 'IDisposable', def: 'Interface for explicit resource release' },
          { term: 'using statement', def: 'Syntax sugar for try/finally + Dispose' },
          { term: 'IAsyncDisposable', def: 'Awaitable disposal for async resource close' },
          { term: 'String interning', def: 'Sharing one heap instance among identical literals' },
        ],
        mentalModel:
          'The GC cleans rooms whenever it wants; IDisposable is you handing back the key on checkout so the pool/file/socket can be reused now. `using` is the door that always calls checkout, even mid-fire-alarm.',
        thirtySecondAnswer:
          'IDisposable is the deterministic complement to GC — releasing sockets, files, transactions and native handles the GC cannot know about. The `using` statement compiles to try/finally so Dispose runs on exceptions too, and `await using`/IAsyncDisposable handles async close paths. The critical rule is ownership: the container disposes what it created, so injected scoped or singleton dependencies are not yours to dispose. String interning shares one heap instance for identical literals — compiler-folded constants yes, runtime-built strings no unless you call string.Intern (which is permanent).',
        interview: [
          {
            kind: 'concept',
            question: 'What does `using` compile to, and why does that matter under exceptions?',
            answer: 'try/finally around the body calling Dispose — so resources release on the exceptional path as well. That is why DB connections and transactions must be in `using` (or `await using`); otherwise an exception leaks a pool slot or leaves a transaction open.',
            explanation: 'Compiler output knowledge.',
            testing: 'Whether they understand the mechanism, not just hygiene.',
            commonWrong: 'Thinking using is a "nice to have" pattern rather than a deterministic safety structure.',
          },
          {
            kind: 'concept',
            question: 'When should a class implement IDisposable, and what patterns do you follow inside it?',
            answer: 'Owns: unmanaged handles, streams, connections, CTS, tasks/cancellation registrations, SemaphoreSlim waiters, native memory. Patterns: private readonly bool _disposed, ThrowIfDisposed guard, GC.SuppressFinalize(this), DisposeAsync for async resources, chain Dispose(true)/Dispose(false) if a finaliser exists.',
            explanation: 'Practical implementation details.',
            testing: 'Do they know the disposal pattern beyond "call Dispose"?',
            commonWrong: 'Believing you need a finaliser alongside IDisposable.',
          },
          {
            kind: 'concept',
            question: 'Explain string interning — when do identical strings share references, and why does it matter?',
            answer: 'Literals and compile-time constants intern (one shared heap object); runtime-built strings do not unless string.Intern is called. Matters for large hot-string sets (memory savings via Dictionary interning) and for reference-equality bugs — never compare strings with == and expect interning to save you from non-literal sources.',
            explanation: 'Memory model inside the BCL.',
            testing: 'Whether they know interning is opt-in at runtime.',
            commonWrong: 'Assuming interning is automatic for all strings.',
          },
          {
            kind: 'scenario',
            question: 'You call a repository method that opens a connection and forgets a `using`. You see intermittent 10054/connection-pool exhaustion under load. Walk me through the fix.',
            answer: 'Add using/await using around the connection and command, propagate the connection lifetime to the repository, or let the DbContext/connection factory own disposal. Pool exhaustion follows from undetermined handles accumulating until GC/finalisation; measure pool usage to confirm.',
            explanation: 'Common real bug.',
            testing: 'Connecting disposal and pool exhaustion.',
            commonWrong: 'Blaming the network or SQL Server without checking disposal.',
          },
          {
            kind: 'scenario',
            question: 'A background hosted service creates a DbContext per loop iteration. Each iteration has a small allocation — but memory grows slowly. Diagnosis?',
            answer: 'The iterations likely share an injected scoped DbContext (a lifetime violation) or retain CTS registrations/Task instances. Check that DbContexts are created per scope via CreateScope and disposed (either by scoping or explicit await using), and that CTS/linked tokens are disposed.',
            explanation: 'Disposal in hosted services.',
            testing: 'Whether they spot lifetime/capture leaks in long-running code.',
            commonWrong: 'Assuming GC handles DbContext automatically.',
          },
          {
            kind: 'followup',
            question: 'How do you dispose injected dependencies correctly across different DI lifetimes?',
            answer: 'Do not dispose them — the container disposes at the right scope boundary (singleton at app shutdown, scoped at request end, transient when their owning scope ends). To take ownership, inject a factory (IDbConnectionFactory, IServiceScopeFactory) instead of the instance.',
            explanation: 'Follow-up on DI and disposal together.',
            testing: 'Whether they know DI disposal semantics precisely.',
            commonWrong: 'Disposing what you did not create, or not disposing what you created.',
          },
        ],
        sources: [
          { label: 'IDisposable and Dispose pattern', url: 'https://learn.microsoft.com/en-us/dotnet/standard/garbage-collection/implementing-dispose' },
          { label: 'using statement — C# docs', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using' },
          { label: 'String.Intern', url: 'https://learn.microsoft.com/en-us/dotnet/api/system.string.intern' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m3',
    title: 'Async & Concurrency',
    blurb: 'async/await state machines, Task combinators, thread pool mechanics and the deadlock families — the deepest interview layer in .NET.',
    lessons: [
      {
        id: 'dotnet-async-await',
        title: 'async/await & the State Machine',
        priority: 'must',
        minutes: 20,
        summary:
          'async/await is compiler-generated state machinery: your method is rewritten into a struct/state machine, each await is a state, and the continuation hops through the captured context. Understand the rewrite and every common bug — context capture, sync-over-async, ConfigureAwait(false) myths — becomes legible.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'async/await is like ordering food and getting a buzzer. You pick up your groceries elsewhere (the thread does more work), and when the buzzer rings, only the *rest of your order* (the continuation) runs — maybe at the counter you were at (captured context) or a different, faster lane (ConfigureAwait(false)).',
              },
              {
                type: 'p',
                text: 'An `async` method is rewritten by the compiler into a state machine. On the first `await`, the state machine returns to the caller *if the awaited thing is not complete*. When the task completes, a continuation runs the rest of the method — on the captured `SynchronizationContext`/`TaskScheduler` if any (default in ASP.NET Core: none; on a console/main thread: the UI one). This is why async methods feel synchronous-but-suspendable, and why deadlocks occur when you block on them with sync-over-async.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What the compiler actually writes',
            blocks: [
              {
                type: 'steps',
                title: 'Inside the async method rewrite',
                steps: [
                  { title: 'Method becomes a stub', detail: 'The original signature stays; the body is extracted into a struct or class state machine (struct on the fast path, boxed when it awaits and suspends). It starts in a "builder" that owns the Task returned to the caller.' },
                  { title: 'First await', detail: 'The awaited expression is checked via an unsafe awaiter pattern (GetAwaiter, IsCompleted). If already complete, execution continues inline — no suspension, no hop.' },
                  { title: 'Suspend & register continuation', detail: 'Not complete: the state machine saves locals/`this` (boxed!), registers a continuation with the awaited task, and returns to the caller.' },
                  { title: 'Continuation fires', detail: 'On task completion, the continuation is posted to the captured SynchronizationContext (UI/legacy contexts) or the ThreadPool (default). The state machine jumps to the next state.' },
                  { title: 'Method completes', detail: 'Builder sets the Task result/exception. Async methods do not throw to the caller synchronously — an exception early still surfaces via the returned Task.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Execution trace of an awaited call',
                props: {
                  steps: [
                    { node: 'caller', packet: 'call', narration: 'async method starts executing synchronously', detail: 'Everything up to the first await runs on the caller thread — async methods are not "on another thread".' },
                    { node: 'await Task', packet: 'incomplete', narration: 'State saved, continuation registered', detail: 'IsCompleted check fails, the state machine suspends and yields a Task to the caller.' },
                    { node: 'I/O completes', packet: 'IOCP/queue', narration: 'The runtime side of the async pipeline completes the Task', detail: 'True async I/O uses overlapped Win32/epoll under the hood — no thread is blocked waiting.' },
                    { node: 'continuation', packet: 'ThreadPool post', narration: 'Resume on the captured context or the pool', detail: 'In ASP.NET Core there is no SynchronizationContext so it resumes on a pool thread — typically not the same one.' },
                    { node: 'rest of the method', narration: 'Execution continues to next await or return', detail: 'Each await is a state; locals live inside the state machine, not the stack.' },
                  ],
                },
              },
              {
                type: 'qa',
                question: 'What is ConfigureAwait(false) actually about?',
                answer:
                  'It tells the awaiter not to marshal back to a captured SynchronizationContext/TaskScheduler. In libraries it avoids deadlocks and context hops when a caller blocks; in ASP.NET Core there is no SynchronizationContext so it is a no-op — but still good style in library code. It is NOT a thread-affinity or performance magic switch.',
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Modern .NET 8 — top-level and pattern-friendly
public sealed class OrderService(HttpClient http)
{
    public async Task<Order> FetchAsync(Guid id, CancellationToken ct)
    {
        using var resp = await http.GetAsync($"/orders/{id}", ct);
        resp.EnsureSuccessStatusCode();
        return await resp.Content.ReadFromJsonAsync<Order>(ct)
            ?? throw new InvalidOperationException("order missing");
    }
}`,
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical async bug: a controller calls `svc.ComputeAsync().Result` while the service captured a DbContext that must not run concurrently — result: thread-pool starvation or `InvalidOperationException`. In ASP.NET Core the fix is to make the whole call chain async and return `Task<...>` from the controller. On UI/desktop code the fix is ConfigureAwait(false) in library layers and async all the way up — never `.Result`.',
              },
              {
                type: 'qa',
                question: 'Is `async void` ever acceptable?',
                answer: 'Only for event handlers (UI event handlers are the canonical case) because there is no caller to await. Anywhere else it is a landmine — exceptions escape to the thread and crash the process; use `async Task` and await it.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'State machine = compiler rewrite of an async method into suspendable states.',
                'Continuation = the "rest of the method" after an await.',
                'SynchronizationContext = marshal-back target that decides where a continuation runs.',
                'ConfigureAwait = opt out of context capture for a specific await.',
                'Async I/O = OS-supported non-blocking socket/file operations; no thread blocked.',
                'Async all the way up = pattern avoiding sync-over-async at every layer.',
              ] },
            ],
          },
        ],
        takeaways: [
          'async is a compiler rewrite, not a thread switch — code up to the first await runs on the caller.',
          'Every await is a possible suspension point; locals live in the state machine.',
          'Continuations run on the captured SynchronizationContext or the ThreadPool — not "the same thread".',
          'ConfigureAwait(false) is about context capture, not threads or extra performance.',
          'async void is safe only as a UI event handler; everywhere else use async Task.',
        ],
        terminology: [
          { term: 'State machine', def: 'Compiler-generated type holding async method state' },
          { term: 'Continuation', def: 'Code after an await, scheduled on completion' },
          { term: 'SynchronizationContext', def: 'Where continuations get marshalled back to' },
          { term: 'ConfigureAwait', def: 'Opt out of capturing context for one await' },
        ],
        mentalModel:
          'async is a buzzer: your method hands back a Task at the first await, the rest of it is a stored continuation that runs when the buzzer rings — on whatever thread the scheduler decides.',
        thirtySecondAnswer:
          'async/await is compiler-generated state machinery. Compiling an async method produces a state machine; on the first await, if the task is incomplete, the method suspends, saves its locals, and returns a Task to the caller. When the awaited task completes, the continuation runs on the captured SynchronizationContext or on the thread pool — in ASP.NET Core there is no SynchronizationContext so it resumes on a pool thread. This model makes it cheap to write sequential-looking non-blocking code; the trap is blocking on it with `.Result`/`.Wait()` which invites deadlocks and thread-pool starvation.',
        interview: [
          {
            kind: 'concept',
            question: 'What does async/await actually do to your method at compile time?',
            answer: 'Roslyn rewrites it into a state machine class/struct: each await becomes a numbered state, locals move into the state machine fields, the original body becomes a MoveNext-like dispatcher. A builder manages the returned Task; incomplete awaits register continuations.',
            explanation: 'The deepest async question.',
            testing: 'Whether they see async as magic or as a mechanical transformation.',
            commonWrong: 'Believing async methods run on a background thread.',
          },
          {
            kind: 'concept',
            question: 'Why can an async method return a Task even when it throws before any await?',
            answer: 'Because the method is a state machine wrapper — the exception is captured into the builder and surfaced through the Task, never thrown synchronously. This keeps exception-observation semantics uniform (you must await the Task to see the error).',
            explanation: 'Async exception flow nuance.',
            testing: 'Precision about async exceptions.',
            commonWrong: 'Assuming exceptions propagate synchronously before any await.',
          },
          {
            kind: 'concept',
            question: 'Where does the code after `await` actually run?',
            answer: 'On the captured SynchronizationContext (UI, legacy ASP.NET, WinForms/WPF/Blazor Server contexts) or the ThreadPool if there is none — ASP.NET Core has no ambient context, so continuation runs on a pool thread, not necessarily the original.',
            explanation: 'Classic dispatch question.',
            testing: 'Do they know where continuations execute?',
            commonWrong: 'Saying the same thread resumes automatically.',
          },
          {
            kind: 'scenario',
            question: 'Your API is timing out under load and CPU is idle; threads are all waiting. What is happening and what do you change?',
            answer: 'Likely sync-over-async or blocking calls exhausting the thread pool (blockage in `.Result`, `Task.Wait`, `Npgsql`/`SqlClient` synchronous reads, or lock contention). Fix by making the pipeline async end-to-end, removing blocking from async methods, and reviewing DbContext concurrency. Diagnose with thread-pool counters and dump analysis.',
            explanation: 'Operational async debugging.',
            testing: 'Whether they can diagnose starvation from symptoms.',
            commonWrong: 'Reaching for more threads in the pool rather than removing blocking.',
          },
          {
            kind: 'scenario',
            question: 'A library method that you cannot modify blocks internally but you need it from an async endpoint. What are the safe options?',
            answer: 'Call it via `Task.Run` to offload from the pool, accept the overhead and be careful about unboundedness, and prefer a real async sibling if one exists. Wrap with cancellation support; never call `.Result` on an async path.',
            explanation: 'Pragmatic async bridging.',
            testing: 'Trade-off awareness in real code.',
            commonWrong: 'Saying "never use Task.Run in ASP.NET Core" without the blocking nuance.',
          },
          {
            kind: 'followup',
            question: 'You added ConfigureAwait(false) everywhere and a deadlock stopped reproducing. Explain why that works and when it is not enough.',
            answer: 'ConfigureAwait(false) drops the SynchronizationContext capture, so the continuation can run on the pool instead of the context the blocker was waiting on. It avoids the classic UI/ASP.NET-legacy deadlock but does not fix the underlying problem — blocking on async work still consumes a thread and pool slots; the real fix remains not blocking.',
            explanation: 'Follow-up on the most-misused keyword in .NET.',
            testing: 'Whether they understand the mechanism behind ConfigureAwait.',
            commonWrong: 'Saying ConfigureAwait(false) is a deadlocks "fix" rather than avoiding context capture.',
          },
        ],
        sources: [
          { label: 'async/await — C# docs', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/keywords/async' },
          { label: 'Async programming patterns', url: 'https://learn.microsoft.com/en-us/dotnet/standard/async-in-depth' },
          { label: 'ConfigureAwait FAQ', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/using' },
        ],
      },
      {
        id: 'dotnet-combinators',
        title: 'Task, TaskCompletionSource & Combinators',
        priority: 'must',
        minutes: 14,
        summary:
          'Task is a promise object the runtime and your code both complete; TaskCompletionSource is how you build a promise from an event, a callback or a socket. WhenAll/WhenAny turn sequential awaits into concurrency patterns — each with well-defined failure semantics.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A Task is a sealed envelope that will hold an answer (or a reason why not). TaskCompletionSource is the hand that seals it — useful when the answer arrives from a callback or event the Task model does not know about. WhenAll waits for every envelope; WhenAny races the first opened one.',
              },
              {
                type: 'p',
                text: '`Task`/`Task<T>` represent future results and are awaitable exactly-once objects. `TaskCompletionSource<T>` lets you complete a Task from non-Task sources (`ManualResetEventSlim`, events, message subscribers), with `RunContinuationsAsynchronously` to avoid running continuations synchronously on the completer (an easy deadlock/hijack). Combinators: `Task.WhenAll` (aggregate exceptions), `Task.WhenAny` (first finished — beware of orphaned losing tasks), `Task.CompletedTask`/`Task.FromResult` for cheap no-op returns.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Anatomy of TaskCompletionSource',
                steps: [
                  { title: 'Create TCS', detail: '`new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously)` — the option matters if completer thread does expensive/locky work.' },
                  { title: 'Subscribe to source', detail: 'Wire an event handler/callback/socket handler that stores the result.' },
                  { title: 'Complete', detail: 'SetResult/SetException/SetCanceled completes the inner Task, invoking continuations (potentially on the completing thread — hence the option).' },
                  { title: 'Await it', detail: 'Callers await as usual; exceptions become a Faulted Task rather than a synchronous throw.' },
                  { title: 'Dispose/leak', detail: 'TCS has no timeout by default; pair with CancellationToken and a linked CancelAfter timer when you need bounded waits.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'TaskCompletionSource bridging a callback to an await',
                props: {
                  steps: [
                    { node: 'caller', packet: 'await tcs.Task', narration: 'Awaits the synthetic Task', detail: 'The caller sees a normal Task — no knowledge of the callback underneath.' },
                    { node: 'TCS created', packet: 'new TCS<T>', narration: 'Wrapper object created', detail: 'TaskCreationOptions.RunContinuationsAsynchronously avoids completer-side hijack.' },
                    { node: 'external event fires', packet: 'callback', narration: 'Source (MQTT, gRPC stream, event) delivers the payload', detail: 'This is the "hand sealing the envelope" — it does not have to be a Task.' },
                    { node: 'SetResult', packet: 'complete', narration: 'TCS marks the Task done', detail: 'Continuations scheduled; the awaiting method resumes.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// WhenAll — aggregate exceptions
Task<(List<Order>, List<Shipment>)> t = Task.WhenAll(_orders.GetAsync(ids, ct), _ship.GetAsync(ids, ct));
var (orders, ships) = await t; // rethrows first exception; inspect t.Exception for all

// WhenAny with cancellation of losers — a common pattern
var first = await Task.WhenAny(slaveTasks);           // losing tasks keep running!
_ = await first;                                       // get the winner's result
foreach (var t2 in slaveTasks.Except([first])) await t2.Cast<object?>(); // observe exceptions

// Cheap Tasks that are not allocations traps
Task.FromResult(42);
Task.CompletedTask;
Task.FromException(new InvalidOperationException());`,
              },
              {
                type: 'callout',
                tone: 'why',
                title: 'Why TaskCompletionSource exists',
                text: 'Many lower-level sources (hardware events, callback-based SDKs, message brokers) are not Task-shaped. TCS is the bridge, used by every gRPC/MQTT/Socket streaming wrapper and by `CancellationTokenSource.Token.Register` internally. It is also the basis of async producer/consumer primitives (`AsyncManualResetEvent`, `SemaphoreSlim`’s async waits).',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A fan-out endpoint parallelises three downstream HTTP calls with `Task.WhenAll(...)` — latency drops from the sum of the call latencies to the max while DB work is overlapped. Long-polling over a WebSocket is implemented as `await tcs.Task.WaitAsync(CancellationToken);` with a cancellation-linked timeout; when the message arrives from the socket pump, `tcs.SetResult(msg)` completes the awaiting caller.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Task = awaitable promise of a value or error.',
                'TaskCompletionSource = manual completion handle for a Task.',
                'WhenAny = first-completed race; losers keep running.',
                'AggregateException = collection of task failures exposed by WhenAll.',
                'RunContinuationsAsynchronously = option preventing synchronous continuation on completer.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Task is a promise; TCS is the manual sealer — the bridge from callback-world to await-world.',
          'Always set RunContinuationsAsynchronously when completion happens from a hot path.',
          'WhenAll rethrows the first exception; inspect the Task for aggregate details.',
          'WhenAny only tells you the winner — losers keep running and can leak/fail unobserved.',
          'Prefer Task.CompletedTask/FromResult for allocation-free returns.',
        ],
        terminology: [
          { term: 'TaskCompletionSource', def: 'Object you use to complete a Task manually' },
          { term: 'WhenAll', def: 'Await many tasks; aggregate failures' },
          { term: 'WhenAny', def: 'Await whichever task completes first' },
          { term: 'RunContinuationsAsynchronously', def: 'TCS/Task option forcing continuations to the pool' },
        ],
        mentalModel:
          'Task = sealed envelope; TCS = the hand sealing it. WhenAll waits for every envelope; WhenAny races the first opened, leaving the rest unopened.',
        thirtySecondAnswer:
          'Task/Task<T> represent an in-progress or completed async result; awaiting is safe and cheap. TaskCompletionSource<T> lets you complete such a Task manually — the standard bridge from callback, event or socket sources into async/await, ideally with TaskCreationOptions.RunContinuationsAsynchronously so continuations do not hijack the completer. Task.WhenAll waits for a set and aggregates exceptions; Task.WhenAny races the first completed task and leaves losers running unless you cancel or drain them; Task.CompletedTask/FromResult/TCS cover the no-op/value/error shapes without allocations.',
        interview: [
          {
            kind: 'concept',
            question: 'What is the difference between Task.Run, Task.FromResult and TaskCompletionSource?',
            answer: 'Task.Run schedules CPU work on the thread pool (it is work, not a stub). Task.FromResult wraps an already-available result — no scheduling, no allocation for the trivial Task case. TaskCompletionSource is for when you have a source that is neither CPU nor IO, like an external event; you complete it manually.',
            explanation: 'Distinguishing the three is a common confusion.',
            testing: 'Whether they reach for the right primitive per situation.',
            commonWrong: 'Using Task.Run as a "make it async" fix for IO-bound code.',
          },
          {
            kind: 'concept',
            question: 'How do exceptions flow in Task.WhenAll, and what do you do with them?',
            answer: 'WhenAll rethrows the first faulting task when awaited, but all failures are captured in the returned Task.Exception (AggregateException). To see all failures, inspect `t.Exception.InnerExceptions` after awaiting; for many concurrent failures, this is how you report or retry selectively.',
            explanation: 'Nuanced exception semantics.',
            testing: 'Precision on aggregate exception handling.',
            commonWrong: 'Thinking only the first exception is captured — it is rethrown, not only captured.',
          },
          {
            kind: 'concept',
            question: 'Why would you pass TaskCreationOptions.RunContinuationsAsynchronously to a TaskCompletionSource?',
            answer: 'Continuations normally run inline on the thread that completes the Task. If that completer is a socket pump or event handler doing hot work, inline continuation can cause reentrancy, lock contention, or even deadlock. The option forces continuations into the pool.',
            explanation: 'Deep TCS semantics.',
            testing: 'Whether they know the subtle failure mode.',
            commonWrong: 'Never having seen this option and guessing.',
          },
          {
            kind: 'scenario',
            question: 'You fan out to 3 services with Task.WhenAny and only read the winner. Intermittent "unobserved exceptions" and slow tail. What is wrong?',
            answer: 'WhenAny returns the first; the losers keep running and can fail silently or keep sockets open. Fix: cancel losers on the winning signal, await them with exception observation, and consider Polly timeout/retry policies instead of hand-rolling.',
            explanation: 'Practical WhenAny hazard.',
            testing: 'Awareness of unobserved and leaked loser tasks.',
            commonWrong: 'Assuming WhenAny cancels the losers automatically.',
          },
          {
            kind: 'scenario',
            question: 'A long-polling endpoint must wait on a real-time broker message. How do you implement it?',
            answer: 'Create TCS, subscribe to the broker event, SetResult in the handler, wait with `await tcs.Task.WaitAsync(ct or timeout)` so callers can be cancelled, and ensure per-request TCS instances (not shared) plus cleanup via CancellationToken registration.',
            explanation: 'Real async bridge pattern.',
            testing: 'Whether they can design with TCS.',
            commonWrong: 'Spinning with Task.Delay in a loop; blocking the socket pump.',
          },
          {
            kind: 'followup',
            question: 'What replaced TaskCompletionSource idioms in modern .NET for channel-like patterns?',
            answer: 'System.Threading.Channels: Channel<T> with Writer/Reader, backpressure, single/multiple reader-writer models, and native async support. For fan-in of async streams you use IAsyncEnumerable; TCS remains the right tool for one-shot bridges.',
            explanation: 'Modernisation follow-up.',
            testing: 'Whether they know current idiomatic options.',
            commonWrong: 'Reaching for TCS everywhere including producer/consumer patterns.',
          },
        ],
        sources: [
          { label: 'Task-based asynchronous pattern', url: 'https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/task-asynchronous-pattern-tap' },
          { label: 'TaskCompletionSource<T>', url: 'https://learn.microsoft.com/en-us/dotnet/api/system.threading.tasks.taskcompletionsource-1' },
          { label: 'Consuming the Task-based Async Pattern', url: 'https://learn.microsoft.com/en-us/dotnet/standard/parallel-programming/consuming-the-task-based-asynchronous-pattern' },
        ],
      },
      {
        id: 'dotnet-threadpool-sync',
        title: 'ThreadPool, Cancellation & Sync-over-Async',
        priority: 'must',
        minutes: 18,
        summary:
          'The thread pool is a shared global scheduler with limited threads and hill-climbing injection; every blocking call on the pool borrows from everyone else. Cancellation must be cooperative (CancellationToken), throttling async work uses SemaphoreSlim, and the sync-over-async family — `.Result`, `.Wait()`, `lock` around awaits — is where real deadlocks and starvations live.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'The thread pool is one shared team of couriers for the whole city. A courier who stops to wait in a queue is not delivering — everyone’s parcels slow down. Cancellation is the message that says "don’t start this delivery if you see it in time"; SemaphoreSlim is the "only four couriers in this alley at once" rule.',
              },
              {
                type: 'p',
                text: 'The **ThreadPool** has worker threads for compute and I/O completion threads; queue lengths are monitored and the pool injects threads slowly (hill-climbing). Blocking awaits or `.Result` on pool threads removes capacity and adds latency globally. `CancellationToken` makes async work cooperative — check `ct.IsCancellationRequested`, throw `OperationCanceledException`, pass tokens down. `SemaphoreSlim` throttles async concurrency; `lock`/`Monitor` protects shared state but must never be held across an `await`.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'What happens on ThreadPool saturation',
                steps: [
                  { title: 'Queue grows', detail: 'Local work-stealing queues per thread plus one global queue; work-stealing keeps the local side cheap.' },
                  { title: 'Hill-climbing injection', detail: 'The scheduler gradually injects threads (~1 per second above min threads) to find the throughput sweet spot. Starvation shows as slow ramp-up under burst load.' },
                  { title: 'Min/max threads', detail: 'Min threads can be raised for known bursty workloads; max is a guardrail, not a throughput lever. `ThreadPool.SetMinThreads` is a last resort.' },
                  { title: 'Symptoms', detail: 'Latency spikes, ThreadPool.QueueLength rising, CPU idle, GC/lock contention rising. Counters: `ThreadPool Thread Count`, `ThreadPool Pending Work Items`.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Cancellation from token to effect',
                props: {
                  steps: [
                    { node: 'caller', packet: 'CancellationTokenSource', narration: 'Caller owns the token source', detail: 'Sources can be linked (CreateLinkedTokenSource), cancelled after a delay (CancelAfter), and observed by any number of receivers.' },
                    { node: 'CancellationToken', packet: 'token', narration: 'Passed down through every async layer', detail: 'A struct that is cheap to copy; each async API takes it as the last parameter.' },
                    { node: 'http with ct', packet: 'ct IsCancellationRequested', narration: 'Awaited operations register and abort early', detail: 'HttpClient, EF, gRPC, sockets all honour the token — code without a ct parameter is un-cancellable.' },
                    { node: 'cancellation observed', packet: 'OperationCanceledException', narration: 'Throws as cancellation, not as an error', detail: 'Callers distinguish OCE from real failures and may return 499/504 in HTTP contexts.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Throttle with SemaphoreSlim, not Task.Delay
var gate = new SemaphoreSlim(5);
var tasks = urls.Select(async u =>
{
    await gate.WaitAsync(ct);          // wait for a slot
    try { return await _http.GetStringAsync(u, ct); }
    finally { gate.Release(); }        // always in finally
});
var bodies = await Task.WhenAll(tasks);

// Sync-over-async families
var x = longOp.Task.Result;          // blocks a pool thread; deadlock risk under SynchronizationContext
lock (_gate) { await DoAsync(); }    // not allowed — you cannot await inside a lock

// Cooperative cancellation
public async Task<Report> BuildAsync(Query q, CancellationToken ct)
{
    var rows = await _db.Where(q).ToListAsync(ct);  // EF Core supports the token
    ct.ThrowIfCancellationRequested();
    return new Report(rows);
}`,
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical service caps parallelism to downstream providers: `var gate = new SemaphoreSlim(concurrency: 10)` per provider, or a Polly `MaxParallelism`/`Bulkhead` policy; `HttpClient` typed clients with `PooledConnectionLifetime` for DNS; `CancellationToken` piped from `HttpContext.RequestAborted` so abandoned requests stop downstream work; `Channel<T>` decouples fast producers from slow consumers.',
              },
              {
                type: 'qa',
                question: 'Why can’t you `lock` around an await?',
                answer: 'You may suspend while holding the lock and resume on a different thread — the Monitor is thread-bound; a lock cannot be held across a suspension. Use SemaphoreSlim.WaitAsync for an async-compatible critical section.',
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'vs Java',
                text: 'Java: ThreadPoolExecutor + CompletableFuture, virtual threads (Project Loom, JDK 21) make blocking cheap again and mostly dissolve the async-vs-blocking dilemma on the JVM. .NET has no cheap blocking — async remains the model — though .NET 9 adds better tracing of blocked pools. Java cancellation is less standardised (no CancellationToken equivalent in the BCL).',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Work-stealing queue = per-thread dequeues plus a global queue for the pool.',
                'Hill-climbing = pool’s adaptive thread-injection strategy.',
                'CancellationTokenSource / Token = cooperative cancellation pair.',
                'SemaphoreSlim = async-friendly throttling primitive.',
                'Lock convoy = contention pattern where blocking escalates under load.',
                'Sync-over-async = blocking on async work (.Result/.Wait/.GetAwaiter().GetResult).',
              ] },
            ],
          },
        ],
        takeaways: [
          'Thread pool capacity is shared: blocking one work item slows every request.',
          'Min threads help bursts but are a band-aid; removing blocking is the fix.',
          'Cancellation is cooperative — pass CancellationToken everywhere, check and throw.',
          'SemaphoreSlim.WaitAsync is the async-safe throttle; `lock` cannot span awaits.',
          'Sync-over-async families (.Result/.Wait) cost a thread plus risk deadlocks.',
        ],
        terminology: [
          { term: 'ThreadPool', def: 'Shared worker scheduler for compute and queued work' },
          { term: 'CancellationToken', def: 'Cooperative cancellation signal passed through async pipelines' },
          { term: 'SemaphoreSlim', def: 'Async-compatible concurrency limiter' },
          { term: 'Sync-over-async', def: 'Blocking on async work, wasting a thread and risking deadlock' },
        ],
        mentalModel:
          'One shared courier team: couriers waiting in queues (blocking) starve everyone. Cancellation is the "skip that delivery" message; SemaphoreSlim is the "N at a time in this alley" rule.',
        thirtySecondAnswer:
          'The thread pool is a shared scheduler with work-stealing queues and hill-climbing thread injection; any blocking work item is capacity removed from all requests. Real async code should never block: use await end-to-end, SemaphoreSlim.WaitAsync rather than locks, and pass CancellationToken down from HttpContext.RequestAborted so abandoned work stops. Sync-over-async (.Result/.Wait) both wastes a thread and can deadlock when a SynchronizationContext exists — which is why ASP.NET Core, with no ambient context, is merely starved rather than deadlocked when you block.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through thread pool mechanics — queues, injection, and why blocking is expensive.',
            answer: 'Per-thread local work-stealing queues plus a global queue; the pool injects threads slowly using hill-climbing to find the sweet spot. Blocking a work item removes it from useful work while its thread sits; under load, saturation shows as queue growth with idle CPU.',
            explanation: 'The deepest async/concurrency question.',
            testing: 'Whether they understand pool mechanics, not just "threads exist".',
            commonWrong: 'Believing adding min threads or max threads fixes starvation.',
          },
          {
            kind: 'concept',
            question: 'What is CancellationToken actually doing — and why is cancellation cooperative?',
            answer: 'A CancellationToken is a callback registration + an IsCancellationRequested flag. It is cooperative because the runtime does not abort threads; awaited operations (HttpClient, EF, gRPC) register a callback that triggers the underlying abort. Without a token parameter, an operation cannot be cancelled cleanly.',
            explanation: 'Core cancellation model.',
            testing: 'Do they know cancellation is opt-in by API design?',
            commonWrong: 'Thinking you can kill a Task or that CTS.Dispose cancels.',
          },
          {
            kind: 'concept',
            question: 'Why can’t you `lock` around an await, and what do you use instead?',
            answer: 'A Monitor/Mutex is thread-affine and an await may resume on a different thread — the lock would be released by a different thread or left held. Use SemaphoreSlim.WaitAsync for async critical sections, or restructure with Channels/IAsyncEnumerable for pipelining.',
            explanation: 'Compiler-enforced rule and its workaround.',
            testing: 'Whether they know the async-critical-section pattern.',
            commonWrong: 'Suggesting a lock with a spin-wait or Monitor.Pulse/Wait with async.',
          },
          {
            kind: 'scenario',
            question: 'Your API is slow under load with 100% idle CPU. ThreadPool queue grows. What is the first thing you check, and how do you fix it?',
            answer: 'Look for blocking (`.Result`, `.Wait`, `Thread.Sleep`, synchronous file/network calls) and long-running work hogging pool threads. Convert to async, offload genuine CPU-bound work to Task.Run or a channel-based worker, cap concurrency with SemaphoreSlim. Confirm via dotnet-counters ThreadPool Thread Count / Pending Work Items.',
            explanation: 'Most common server-side async bug.',
            testing: 'Do they reach for a fix that removes blocking rather than resizing the pool?',
            commonWrong: 'Raising SetMinThreads and calling it fixed.',
          },
          {
            kind: 'scenario',
            question: 'You must avoid hitting a vendor API more than five times concurrently and cancel all in-flight calls when a request is aborted. Design it.',
            answer: 'A shared SemaphoreSlim(5) per vendor, wait with the request CancellationToken, pass the token to the HttpClient call (AbortRequests on abort), and release in finally. For longer pipelines, use a typed HttpClient with Polly rate limiter + bulkhead policies.',
            explanation: 'Concrete throttling + cancellation.',
            testing: 'Practical concurrency design.',
            commonWrong: 'Locking around Task.Delay for throttling; ignoring the request’s Abort signal.',
          },
          {
            kind: 'followup',
            question: 'Why does .NET discourage SetMinThreads tuning on high-traffic services?',
            answer: 'It is a blunt lever: it creates unnecessary thread allocation and memory cost and hides blocking; the real issue is blocking work items. Tuning is acceptable for short, known startup bursts (e.g. background workers doing sync IO), but production fixes are async end-to-end.',
            explanation: 'Follow-up on the most common band-aid.',
            testing: 'Nuance about a popular but fragile tuning knob.',
            commonWrong: 'Believing higher min threads == higher throughput.',
          },
        ],
        sources: [
          { label: 'Thread pool — .NET runtime design', url: 'https://learn.microsoft.com/en-us/dotnet/api/system.threading.threadpool' },
          { label: 'Cancellation in managed threads', url: 'https://learn.microsoft.com/en-us/dotnet/standard/threading/cancellation-in-managed-threads' },
          { label: 'SemaphoreSlim', url: 'https://learn.microsoft.com/en-us/dotnet/api/system.threading.semaphoreslim' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m4',
    title: '.NET Ecosystem',
    blurb: 'Modern .NET vs Framework vs Standard, SDK vs runtime, assemblies & NuGet, configuration and the logging abstractions — the vocabulary around the code.',
    lessons: [
      {
        id: 'dotnet-platform-versions',
        title: '.NET 8/9 vs Framework vs Standard',
        priority: 'good',
        minutes: 10,
        summary:
          '.NET (Core) is the cross-platform, open-source present; .NET Framework 4.x is the Windows-only past still running in enterprises; .NET Standard is the contract that let libraries serve both. In 2025 you target .NET 8/9 and know Framework only to migrate away from it.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: '.NET Framework is an old brick-and-mortar store that is still trading but gets no new stock; .NET (Core) is the modern open warehouse — cross-platform, faster, with a yearly release train. .NET Standard was the shared shopping list both stores accepted; since .NET Standard 2.1 and .NET 5, the list has been retired — new libraries just target modern .NET.',
              },
              {
                type: 'p',
                text: '**.NET Framework 4.8** is Windows-only, closed-source, feature-frozen (no C# 8+ language features), still hosting legacy ASP.NET (System.Web), WCF and WinForms apps. **.NET 8/9** is cross-platform, open-source, the only thing supported for new work; .NET 8 LTS (Nov 2023–Nov 2026), .NET 9/10 STS cadence, even years LTS. **.NET Standard** (1.0–2.1) was a binary-compatibility contract for class libraries; only relevant today when a library must still load into Framework apps.',
              },
              {
                type: 'table',
                headers: ['', '.NET Framework 4.8', '.NET 8/9', '.NET Standard 2.x'],
                rows: [
                  ['Status', 'Maintenance only (still in support via Windows)', 'Active (8 = LTS, 9 = STS)', 'Frozen contract, no new versions'],
                  ['OS', 'Windows only', 'Linux, macOS, Windows, containers', 'n/a — a spec'],
                  ['Language', 'C# 7.3 max', 'C# 12/13', 'n/a'],
                  ['Web stack', 'ASP.NET (System.Web), WCF', 'ASP.NET Core (Kestrel, minimal APIs, gRPC)', 'n/a'],
                  ['Target when', 'Maintaining legacy WinForms/WCF/ASP.NET apps', 'Anything new', 'A library must still run on Framework'],
                ],
              },
              {
                type: 'callout',
                tone: 'tip',
                title: 'SDK vs runtime — the interview shorthand',
                text: 'The **SDK** (dotnet CLI, compilers, templates) builds and packages; the **runtime** executes. A production container ships the runtime (or a self-contained/native-AOT binary) plus your app — not the SDK — which shrinks images (aspnet:8.0 ≈ 110MB vs sdk:8.0 ≈ 720MB). In CI you build in the SDK image and copy the publish output into a runtime image (multi-stage Dockerfile).',
              },
              {
                type: 'p',
                text: '**Assemblies & NuGet**: a compiled DLL/EXE (PE) with IL + metadata; NuGet is the package manager that resolves dependency graphs (restore, version ranges, transitive dependencies, `dotnet nuget.locals`, feed configuration in nuget.config). Modern conventions: `Directory.Build.props` for shared versions, Central Package Management (`Directory.Packages.props`) to pin versions once for a whole repo.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Internals worth knowing',
            blocks: [
              {
                type: 'steps',
                title: 'How a publish is assembled',
                steps: [
                  { title: 'dotnet publish', detail: 'Resolves NuGet graph, compiles, then produces either framework-dependent (expects a runtime installed) or self-contained (bundles the runtime) output; ready-to-run/native AOT are publish options.' },
                  { title: 'Trimming', detail: 'PublishTrimmed removes unused code via an ILLink analysis; reflection usage must be annotated (`DynamicallyAccessedMembers`) or it gets cut — a classic AOT/trim bug source.' },
                  { title: 'Runtimes & RID', detail: 'The runtime identifier (linux-x64, win-x64, linux-musl-arm64 for Alpine) decides which native dependencies and libhostpolicy ship.' },
                  { title: 'NuGet restore', detail: 'Resolves versions (lowest applicable for ranges in NuGet, highest for direct refs with floating behaviour), writes project.assets.json then obj/ artifacts, applying nuget.config sources hierarchically.' },
                ],
              },
              {
                type: 'qa',
                question: 'Is .NET Standard still a thing?',
                answer: 'Frozen — no new versions and no new library targets beyond netstandard2.0/2.1 except when a shared library must load into .NET Framework. Modern libraries target `net8.0;net9.0` multi-targeting or just the current LTS.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'LTS/STS = long-term support (36 months) vs standard support (18 months) releases.',
                'SDK = toolchain to build/publish; runtime = what executes published apps.',
                'Framework-dependent vs self-contained = expecting the host runtime vs bundling it.',
                'RID = runtime identifier (linux-x64, win-x64) governing native assets.',
                'Central Package Management = single Directory.Packages.props for version pinning.',
                'Trimming/Native AOT = shrinking publishes by removing/compiling ahead unused code.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Only .NET (Core) 8/9 is a supported target for new code; Framework 4.8 is maintenance-only.',
          '.NET Standard is a retired contract — useful only for Framework compat.',
          'SDK builds, runtime runs; production images ship the runtime, not the SDK.',
          'Versioning: .NET 8 = LTS (36 months), yearly cadence, even-numbered releases LTS.',
          'NuGet restore resolves a graph; CPM keeps versions consistent across a repo.',
        ],
        terminology: [
          { term: 'LTS', def: 'Even-numbered .NET release, 36 months of support' },
          { term: 'SDK / Runtime', def: 'Build toolchain vs execution engine' },
          { term: 'RID', def: 'Runtime identifier selecting OS/architecture assets' },
          { term: 'CPM', def: 'Central Package Management via Directory.Packages.props' },
        ],
        mentalModel:
          'One live platform (.NET), one frozen ancestor (Framework), and a retired compatibility contract (Standard). SDK builds, runtime runs.',
        thirtySecondAnswer:
          '.NET today means the cross-platform open-source .NET 8 (LTS) / 9 (STS) line; .NET Framework 4.8 is Windows-only and in maintenance for legacy apps; .NET Standard was the compatibility contract that let class libraries serve both and is now frozen. The SDK compiles and publishes (dotnet CLI, NuGet restore, publish modes like framework-dependent, self-contained, trimmed, native AOT); the runtime executes — production containers ship only the runtime or a self-contained binary, keeping images small.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain the difference between .NET, .NET Core, .NET Framework and .NET Standard.',
            answer: 'One continuous platform: .NET Core 1–3.1 → renamed ".NET" from 5. It is cross-platform, open source, and the only supported target for new work. .NET Framework 4.8 is the Windows-only legacy implementation for ASP.NET (System.Web), WCF, WinForms. .NET Standard was the API contract letting class libraries run on both — frozen, only used for Framework compatibility today.',
            explanation: 'Baseline platform question.',
            testing: 'Whether the timeline and naming make sense to them.',
            commonWrong: 'Claiming .NET Core and .NET 5+ are different platforms, or that Standard is a successor of Core.',
          },
          {
            kind: 'concept',
            question: 'SDK vs runtime — what goes into a production container and why?',
            answer: 'Runtime only (aspnet:8.0 base) because nothing at runtime compiles unless you publish AOT; SDK images are ~6x larger and add attack surface. Multi-stage Dockerfile builds in the SDK image, copies the publish output to a runtime image. Self-contained publishing removes the need for a managed runtime but still ships native deps.',
            explanation: 'Ops-relevant platform detail.',
            testing: 'Whether they understand image size/attack surface implications.',
            commonWrong: 'Shipping the SDK to production.',
          },
          {
            kind: 'concept',
            question: 'What does a NuGet restore actually do?',
            answer: 'Reads each ProjectReference and PackageReference, resolves the dependency graph applying version ranges and nuget.config sources, writes project.assets.json and the obj/ files that drive compile, and honors Central Package Management versions.',
            explanation: 'Build-system internals.',
            testing: 'Whether they understand the build resolution step.',
            commonWrong: 'Thinking restore just downloads DLLs.',
          },
          {
            kind: 'scenario',
            question: 'Your company has a legacy service on .NET Framework 4.8 (ASP.NET + WCF). What is your migration path?',
            answer: 'Port to ASP.NET Core (8) — WCF becomes gRPC or a SOAP-compatible CoreWCF shim; System.Web-specific features (session, forms auth) need refactoring; libraries that are netstandard2.0 continue to work; test coverage comes first, then strangler-fig migration with YARP as a reverse proxy to shift traffic gradually.',
            explanation: 'Realistic platform migration.',
            testing: 'Practical migration planning.',
            commonWrong: 'Assuming a big-bang rewrite or that WCF fully ports directly.',
          },
          {
            kind: 'scenario',
            question: 'A shared team library still targets netstandard2.0. What is the cost, and how would you move it forward?',
            answer: 'You lose modern APIs (Span, IAsyncEnumerable, source-gen improvements, FrozenDictionary). Multi-target to `net8.0;net9.0` (plus netstandard2.0 if a Framework consumer still exists), use conditional compilation for the modern paths, and keep one source tree.',
            explanation: 'Library versioning strategy.',
            testing: 'Whether they know multi-targeting.',
            commonWrong: 'Thinking netstandard2.0 is the modern best practice.',
          },
          {
            kind: 'followup',
            question: 'When would you pick self-contained or Native AOT publishing over framework-dependent?',
            answer: 'Self-contained when the host controls the runtime (Linux images you fully own, plugin-ish scenarios); Native AOT when cold start and image size dominate (serverless, CLI) and you can live with reflection constraints. Otherwise framework-dependent with a pinned runtime is simplest and patches with the runtime image.',
            explanation: 'Publish-mode trade-offs.',
            testing: 'Knowing the modern deployment menu.',
            commonWrong: 'Believing framework-dependent is always right.',
          },
        ],
        sources: [
          { label: '.NET versions and support', url: 'https://learn.microsoft.com/en-us/dotnet/core/releases-and-support' },
          { label: '.NET Standard overview', url: 'https://learn.microsoft.com/en-us/dotnet/standard/net-standard' },
          { label: 'Publish and trim', url: 'https://learn.microsoft.com/en-us/dotnet/core/deploying/trimming/trim-self-contained' },
        ],
      },
      {
        id: 'dotnet-config-logging',
        title: 'Configuration & Logging Abstractions',
        priority: 'good',
        minutes: 11,
        summary:
          'Configuration is a layered provider chain (appsettings → environment → user secrets → env vars → Key Vault) producing a flattened key-value tree; logging is ILogger<T> with providers, scopes and structured templates — both are DI-level services with well-defined precedence rules.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Configuration is a stack of transparent sheets: defaults at the bottom, appsettings.json, then appsettings.{Environment}.json, user secrets, environment variables, command line, Key Vault — later sheets overwrite earlier keys by position. Logging is a radio broadcast where the message is structured (template + args), and each station (Console, OTLP, Seq) decides how to render it.',
              },
              {
                type: 'p',
                text: '`IConfiguration` is a read-only tree built from providers in registration order — last-registered provider wins on duplicate keys; sections are flattened as `Key:SubKey`. Options use `IOptions<T>` (singleton snapshot), `IOptionsSnapshot<T>` (per-scope, reload-aware) and `IOptionsMonitor<T>` (live change notifications). Logging: `ILogger<T>` with structured templates — `logger.LogInformation("Order {OrderId} charged {Amount}", id, amount)` — providers (Console, Debug, EventSource, OpenTelemetry) render from the template + state; scopes add correlation; `LoggerFilterConfigureOptions` and `LogLevels` control production.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'How config and logs are resolved',
                steps: [
                  { title: 'Build the tree', detail: 'WebApplicationBuilder adds JSON, env vars (prefix-agnostic or prefixed), user secrets in dev, then command line. Duplicate keys: last registered provider wins; the tree is flattened to `Foo:Bar` paths.' },
                  { title: 'Bind to options', detail: '`services.AddOptions<T>().BindConfiguration("Section").ValidateDataAnnotations()` produces IOptionsSnapshot per DI scope; validation can fail fast on startup (ValidateOnStart).' },
                  { title: 'Log a line', detail: 'Template is compiled into a LogDefineOptions + cached LoggerMessage struct (source-generated `[LoggerMessage]`) to avoid boxing/allocating; state flows to providers as a structured bag of key/value pairs.' },
                  { title: 'Filter by category/level', detail: 'Each provider has a minimum level; per-category rules can override (e.g. `Microsoft.AspNetCore: Warning`). In production the console provider usually drops to Information/Warning.' },
                  { title: 'Scopes', detail: '`logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = x })` — correlated log entries across a request when a provider supports it (Application Insights, Serilog, OTLP).' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Web app — builder pattern combines config
var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddAzureKeyVault(...);  // last registration wins
builder.Services.AddOptions<SmtpOptions>()
    .BindConfiguration("Smtp")
    .ValidateDataAnnotations()
    .ValidateOnStart();

// Structured log — use the source-generator for hot paths
public static partial class OrderLogs
{
    [LoggerMessage(EventId = 1001, Level = LogLevel.Information,
        Message = "Order {OrderId} charged {Amount}")]
    public static partial void OrderCharged(ILogger logger, Guid orderId, decimal amount);
}`,
              },
              {
                type: 'qa',
                question: 'What is the actual difference between IOptions, IOptionsSnapshot and IOptionsMonitor?',
                answer:
                  'IOptions: singleton default value — no reload. IOptionsSnapshot: scoped, reflects configuration at the start of the scope (per-request in ASP.NET Core). IOptionsMonitor: singleton with live change notifications via OnChange — use in singletons that must react to config changes.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Configuration provider = source (JSON, env, secret store, command line) registered in order.',
                'Options pattern = typed binding of config sections with validation/reload semantics.',
                'Structured logging = key/value event shape rather than interpolated strings.',
                'LoggerMessage source generator = compile-time logging helper avoiding allocations.',
                'Log scope = correlated data attached to a group of log entries.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Config providers apply in registration order, later wins; sections flatten to `A:B` paths.',
          'IOptions vs IOptionsSnapshot vs IOptionsMonitor = singleton vs scope-reload vs live changes.',
          'Structured logging keeps templates and args separate — grep-able and query-able.',
          'Use LoggerMessage source generator for hot log paths to avoid boxing/allocations.',
          'ValidateOnStart surfaces bad config at startup, not the first request.',
        ],
        terminology: [
          { term: 'IConfiguration', def: 'Unified config tree from layered providers' },
          { term: 'IOptionsSnapshot', def: 'Per-scope, reload-aware option binding' },
          { term: 'Structured logging', def: 'Template + args event shape, queryable' },
          { term: 'Log scope', def: 'Correlation context attached to log entries' },
        ],
        mentalModel:
          'Config = a stack of transparent sheets, last one wins; logging = a broadcast of structured events that providers render separately.',
        thirtySecondAnswer:
          'Configuration is a chain of providers — appsettings.json, environment-specific overrides, user secrets in dev, environment variables, command line, secret managers — registered in order with later providers winning on duplicate keys, flattened to `Section:Key` paths and bound to typed options. Options come in three flavours: IOptions (singleton snapshot), IOptionsSnapshot (per-request reload) and IOptionsMonitor (live change notifications). Logging is the ILogger abstraction: structured templates with args, per-category filter rules, scopes for correlation, and providers (console, OTLP, Serilog) that decide rendering — with the `[LoggerMessage]` source generator for allocation-free hot-path logs.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain the configuration provider precedence in ASP.NET Core.',
            answer: 'Default order (lowest to highest): appsettings.json, appsettings.{Environment}.json, user secrets (dev only), environment variables, command-line args. Anything registered after overrides anything before; the tree flattens to `Section:Key` paths. Key Vault or other secret managers are usually registered last (highest precedence) with secrets excluded from appsettings.',
            explanation: 'Ops-critical knowledge.',
            testing: 'Whether they can debug "why is this value being ignored?".',
            commonWrong: 'Believing JSON overrides environment variables.',
          },
          {
            kind: 'concept',
            question: 'Why does structured logging matter more than writing informative log messages?',
            answer: 'Structured logs keep keys separate from values so backends can query/filter/aggregate (OrderId=X, Amount>100) and correlate across requests via scopes. Interpolated strings lose the structure and can only be grepped; they also allocate. Use `LogInformation("...{OrderId}", id)` or the source-generated LoggerMessage.',
            explanation: 'Why structured beats string.Format.',
            testing: 'Whether they understand what providers do with the state.',
            commonWrong: 'Interpolating into the template (loses the structured value).',
          },
          {
            kind: 'concept',
            question: 'IOptions vs IOptionsSnapshot vs IOptionsMonitor — when is each right?',
            answer: 'IOptions: config that does not change at runtime or is used in a singleton with no reload requirement. IOptionsSnapshot: scoped, reload-aware (per request). IOptionsMonitor: live-change notifications from a singleton or hosted service. Injecting IOptionsSnapshot into a singleton is a common DI-lifetime mistake.',
            explanation: 'Core API distinction.',
            testing: 'Precision on the three abstractions.',
            commonWrong: 'Confusing IOptionsSnapshot with IOptionsMonitor.',
          },
          {
            kind: 'scenario',
            question: 'A config value shows stale after you update Key Vault mid-flight. Why, and how do you fix it?',
            answer: 'Providers default to snapshot-at-startup; Key Vault/JSON are loaded at builder time. Enable reload with `reloadOnChange: true` (JSON) or IOptionsMonitor for live changes; for Key Vault, register the provider with ReloadFrequency/SecretRefreshInterval (Azure.Extensions.AspNetCore.Configuration.Secrets) and consume via IOptionsMonitor.',
            explanation: 'Practical reload debugging.',
            testing: 'Whether they know the snapshot-vs-reload behaviour.',
            commonWrong: 'Assuming config hot-reloads by default.',
          },
          {
            kind: 'scenario',
            question: 'In production you need request-scoped correlation IDs in logs and no PII. What do you configure?',
            answer: 'Middleware that sets a log scope (CorrelationId from W3C traceparent or a generated ID), structured logging with allow-listed properties (redaction processor in OpenTelemetry or Serilog enrichers), log-level filtering tuned per category, and OTLP/serilog sink configured to include scope values. Avoid logging request bodies by default.',
            explanation: 'Structured logging at scale.',
            testing: 'Operational logging design.',
            commonWrong: 'Logging entire request/response bodies as JSON strings.',
          },
          {
            kind: 'followup',
            question: 'When would you bring in Serilog vs staying on the built-in ILogger with OpenTelemetry?',
            answer: 'OpenTelemetry + OTLP is the modern default — vendor-neutral exporters, traces + metrics + logs unified. Serilog adds rich sinks, in-process enrichment, Seq integration, and mature filters; it fits teams already using Seq/ELK or needing powerful sinks. Both wrap the same ILogger contract; mixing is fine via a bridge.',
            explanation: 'Tool-choice reasoning.',
            testing: 'Whether they know the modern observability stack.',
            commonWrong: 'Saying Serilog is the only real option.',
          },
        ],
        sources: [
          { label: 'Configuration in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/' },
          { label: 'Options pattern', url: 'https://learn.microsoft.com/en-us/dotnet/core/extensions/options' },
          { label: 'Logging in .NET', url: 'https://learn.microsoft.com/en-us/dotnet/core/extensions/logging' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m5',
    title: 'ASP.NET Core',
    blurb: 'Kestrel, routing, minimal APIs vs controllers, model binding and validation, filters — and where each sits in the request lifecycle.',
    lessons: [
      {
        id: 'dotnet-kestrel-hosting',
        title: 'Kestrel & the Host',
        priority: 'must',
        minutes: 14,
        summary:
          'Kestrel is the cross-platform edge HTTP server the app runs on; the host wires configuration, logging, DI and the generic/web host lifecycle. Your Program.cs builds and starts that pipeline — understanding the boot sequence explains every startup crash and reverse-proxy oddity you will meet.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Kestrel is your app’s own front door and door staff; Nginx/IIS/YARP is the doorman outside. Kestrel speaks HTTP/1.1, HTTP/2 and HTTP/3 (QUIC) directly; a reverse proxy is optional for TLS termination, static assets and load balancing, but Kestrel can do TLS itself too.',
              },
              {
                type: 'p',
                text: '**Kestrel** is ASP.NET Core’s high-performance, cross-platform HTTP server (built on `System.IO.Pipelines`). `WebApplication.CreateBuilder` builds a **host** — configuration sources, DI container, logging, and a lifecycle (`IHostedService` chain: hosted services → middleware pipeline → Kestrel binding). You bind Kestrel to ports (appsettings `Kestrel:EndPoints`, code, or the `ASPNETCORE_URLS` env var), and in production it usually sits behind a reverse proxy (Nginx, IIS in-process, YARP, cloud load balancer) that supplies X-Forwarded-* headers handled by ForwardedHeaders middleware.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Boot sequence of an ASP.NET Core app',
                steps: [
                  { title: 'Build config + logging', detail: '`WebApplication.CreateBuilder(args)` creates builders for configuration, logging, services — each with their default provider chain.' },
                  { title: 'Register services', detail: '`builder.Services.AddX()` fills the IServiceCollection; nothing is instantiated yet.' },
                  { title: 'Build the app', detail: '`builder.Build()` invokes the container build (ServiceProvider) and wires the IHostedService list from registrations.' },
                  { title: 'Start hosted services', detail: 'In order: `IHostedService`s (including your hosted/background services) start sequentially; failures log and can stop the app.' },
                  { title: 'Bind Kestrel & start listening', detail: 'The Kestrel server (itself hosted as `IServer`/hosted infra) binds the endpoints, then `app.Run()` starts accepting connections; each connection goes through the middleware pipeline you registered.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'From socket to your endpoint',
                props: {
                  steps: [
                    { node: 'socket', packet: 'HTTP/1.1, 2, 3', narration: 'Connection accepted by Kestrel', detail: 'Pipelines-based I/O; ALPN negotiates HTTP/2, QUIC for HTTP/3; each endpoint config controls protocols + TLS.' },
                    { node: 'Kestrel server', packet: 'HttpContext', narration: 'Bytes are parsed into HttpContext', detail: 'Connection and request logging can attach here; keep-alive pools connections.' },
                    { node: 'hosted middleware chain', packet: 'pipeline', narration: 'Exception → HTTPS/HSTS → routing → auth → your endpoints', detail: 'Order matters — middleware is a chain of delegates; the wrong order silently skips behaviour.' },
                    { node: 'endpoint', packet: 'result', narration: 'Endpoint executes and writes the response', detail: 'The response buffer flows back through the middleware chain in reverse.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Program.cs — the whole boot config in one file (top-level statements)
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(o =>
{
    o.AddServerHeader = false;                  // security: hide the server header
    o.Limits.MaxConcurrentConnections = 10_000; // backpressure at the edge
    o.Limits.MaxRequestBodySize = 10 * 1024 * 1024;
});
builder.WebHost.UseUrls("http://0.0.0.0:8080");

builder.Services.AddControllers();
var app = builder.Build();

app.UseForwardedHeaders(new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto });
app.MapControllers();
app.Run();`,
              },
              {
                type: 'qa',
                question: 'Do you need Nginx in front of Kestrel on Linux?',
                answer: 'Not required — Kestrel can serve TLS and bind 80/443 directly. A reverse proxy is still common for: external TLS termination and certificate management, static assets, rate limiting/DDoS, and routing across services. Ensure ForwardedHeaders middleware runs (first) so client IPs and scheme are correct.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Kestrel = cross-platform HTTP server, default for ASP.NET Core.',
                'Host = the runtime shell for DI, config, logging and lifecycle.',
                'IHostedService = start/stop-aware long-running component.',
                'Forwarded headers = X-Forwarded-For/Proto handling for reverse-proxy setups.',
                'Pipelines = System.IO.Pipelines buffer abstraction under Kestrel I/O.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Kestrel is your cross-platform edge server; reverse proxies are optional.',
          'CreateBuilder builds configuration + DI + hosting; Build() materialises the container.',
          'Hosted services start sequentially before Kestrel begins accepting requests.',
          'Forwarded headers middleware is required when behind a proxy to get client IP/scheme right.',
          'Kestrel limits (connections, body size, protocols) are real backpressure points.',
        ],
        terminology: [
          { term: 'Kestrel', def: 'Default ASP.NET Core HTTP server (Pipelines-based)' },
          { term: 'WebHost / Host', def: 'Container + config + logging + lifecycle driver' },
          { term: 'IHostedService', def: 'A service the host starts and stops with the app' },
          { term: 'ForwardedHeaders', def: 'Middleware interpreting proxy headers' },
        ],
        mentalModel:
          'Kestrel is the front door with door staff; the host is the building; reverse proxies are the doorman outside.',
        thirtySecondAnswer:
          'Kestrel is ASP.NET Core’s cross-platform HTTP server built on System.IO.Pipelines — it can speak HTTP/1.1, 2 with ALPN and HTTP/3 with QUIC and does TLS itself. `WebApplication.CreateBuilder` builds the host: configuration, logging, DI container, and a lifecycle of hosted services that start in order before Kestrel starts accepting connections. Each connection is parsed into an HttpContext and pushed through your middleware chain to an endpoint. Behind a reverse proxy you must run UseForwardedHeaders so client IP and scheme are correct, and Kestrel limits (concurrent connections, body size) are your edge backpressure points.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through what happens when you start an ASP.NET Core app.',
            answer: 'CreateBuilder configures config/logging/services; Build() materialises the DI ServiceProvider and the hosted services list; Startup of hosts: IHostedServices run StartAsync in order; Kestrel binds endpoints and app.Run() enters the listening loop where connections become HttpContexts through the middleware pipeline.',
            explanation: 'Boot sequence knowledge.',
            testing: 'Whether they see the host as a lifecycle, not just builder syntax.',
            commonWrong: 'Saying "services are instantiated at Build()" — they are created lazily by the container.',
          },
          {
            kind: 'concept',
            question: 'What does Kestrel give you that IIS Express does not, and vice versa?',
            answer: 'Kestrel: cross-platform, high throughput with Pipelines, HTTP/2/3, used in containers and Linux; IIS Express/ASP.NET (Framework) only on Windows, with Windows auth and process management via IIS. IIS + ASP.NET Core module can host Core in-process but adds Windows-only semantics.',
            explanation: 'Platform knowledge.',
            testing: 'Whether they know the hosting surface.',
            commonWrong: 'Thinking IIS is required for Windows.',
          },
          {
            kind: 'concept',
            question: 'Explain hosted services and where they fit in the lifecycle.',
            answer: 'IHostedService implementations registered in DI are started sequentially in registration order at app start, before request handling; they can implement IHostedLifecycleService for started/starting/stopped phases and BackgroundService derives from it to expose ExecuteAsync. They are the mechanism for workers, consumers, warmers.',
            explanation: 'Lifecycle awareness.',
            testing: 'Do they know when hosted services run relative to Kestrel acceptance?',
            commonWrong: 'Believing hosted services start after the pipeline runs.',
          },
          {
            kind: 'scenario',
            question: 'Behind an Azure Front Door, your app sees the Front Door IP as client IP and http as scheme. Diagnose and fix.',
            answer: 'ForwardedHeaders middleware not configured (or in the wrong order). Configure UseForwardedHeaders with the proxy IPs (or KnownProxies) at the top of the pipeline so X-Forwarded-For and X-Forwarded-Proto are honoured; verify with request logging.',
            explanation: 'Common reverse-proxy gotcha.',
            testing: 'Real proxy debugging skills.',
            commonWrong: 'Trusting any X-Forwarded-For value blindly (spoofable without KnownProxies).',
          },
          {
            kind: 'scenario',
            question: 'A request with a 200MB body is rejected by default. Where is this enforced and how do you handle legit large uploads?',
            answer: 'By Kestrel’s MaxRequestBodySize and/or IIS/Form options; raise the limit on the specific endpoint or use `[RequestSizeLimit]`, or stream large uploads to blob storage (using a streaming pipeline rather than buffering), and configure `multipartBodyLengthLimit` for forms.',
            explanation: 'Real body-limit scenario.',
            testing: 'Operational upload handling.',
            commonWrong: 'Globally raising limits as a default.',
          },
          {
            kind: 'followup',
            question: 'How would you make the host itself observable — e.g. detect if a hosted service is dead-locked at startup?',
            answer: 'Hosted options: `IHostLifetime`/`Microsoft.Extensions.Hosting` diagnostics, Health checks with a startup check, `HostOptions.ServicesStartConcurrently` (default false) and startup timeouts (ServicesStartConcurrentlyTimeout in .NET 8+), and structured logging of start/stop events; AppDiagnostics/EventCounters for lifecycle metrics.',
            explanation: 'Production observability nuance.',
            testing: 'Whether they think about lifecycle observability.',
            commonWrong: 'Only knowing how to write hosted services, not how to debug them.',
          },
        ],
        sources: [
          { label: 'Kestrel web server', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel' },
          { label: 'Generic Host', url: 'https://learn.microsoft.com/en-us/dotnet/core/extensions/generic-host' },
          { label: 'Configure HTTP/2 & HTTP/3', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel/http3' },
        ],
      },
      {
        id: 'dotnet-routing-apis',
        title: 'Routing, Controllers vs Minimal APIs',
        priority: 'must',
        minutes: 14,
        summary:
          'Routing maps an incoming URL + verb to an endpoint through the RouteEndpoint graph built at startup; controllers bring attributes/filter/model-binding plumbing, minimal APIs bring terse fluent handlers — the endpoint model underneath is the same, and the choice is a team-maintainability one.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Routing is a building directory: on app start you paste every office (route template + verb + endpoint) onto a floor plan; at request time the lobby (routing middleware) checks the address and sends the visitor to exactly one office. Attributes on controllers and fluent MapGet calls are just two ways to paste offices onto the same plan.',
              },
              {
                type: 'p',
                text: 'Routing matches a request against the **endpoint model**: `MapControllers()` walks controller types and builds `RouteEndpoint`s from attributes (`[Route]`, `[HttpGet]`); `MapGet("/x", () => ...)` builds minimal-API endpoints with the same machinery. Route templates support `{param}`, `{param:int}` constraints, catch-all `{**slug}`, defaults and optional segments. **Controllers vs minimal APIs**: controllers give class-scoped conventions, filters, model binding attributes, view support; minimal APIs give terse handlers, lower ceremony, better AOT/trim friendliness, and per-endpoint filters in 7+, but fewer conventional conveniences (no per-class model binding attributes; auth is policy-based filters).',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Route matching in the request lifecycle',
                steps: [
                  { title: 'Endpoint graph built once', detail: 'At startup, `UseRouting`-aware endpoint data sources (controllers, MapGet, gRPC) contribute endpoints; routing builds a trie (DfaMatcher) keyed by route segments + precedence.' },
                  { title: 'UseRouting', detail: 'Middleware looks up the request in the endpoint graph, sets `HttpContext.SetEndpoint(...)` and route values on RouteContext. If it cannot match → 404 middleware.' },
                  { title: 'UseAuthentication/UseAuthorization', detail: 'Run after routing because they need the endpoint’s [AllowAnonymous]/metadata to decide.' },
                  { title: 'UseEndpoints (MapX)', detail: 'Executes the selected endpoint; minimal APIs create a `RequestDelegate`, controllers go through `ControllerActionInvoker` — both via `IEndpointInvoker`.' },
                  { title: 'Link generation', detail: 'IUrlHelper / LinkGenerator reverse the endpoint graph for URLs from names or types — same source of truth.' },
                ],
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Which API surface fits?',
                props: {
                  options: ['Controller-based', 'Minimal API + record', 'gRPC service', 'MapHub (SignalR)'],
                  scenarios: [
                    { scenario: 'A legacy SOAP/XML-besides team wants a REST API with shared filters, model binding conventions, and views for an admin UI.', correct: 0, explanation: 'Controllers give conventions, filters (IActionFilter), model binding attributes, and view/HTML output — the right fit for complex per-class conventions and shared infrastructure.', wrong: { 1: 'Minimal APIs work but lose the class-scoped conventions and MVC filters that the team is relying on.', 2: 'gRPC is binary/HTTP2 and not XML/REST — wrong transport.', 3: 'SignalR is real-time bidirectional messaging, not request/response REST.' } },
                    { scenario: 'A tiny internal service exposing two GETs and one POST of a typed request, deployed to a Linux container, latency-sensitive.', correct: 1, explanation: 'Minimal APIs: less boilerplate, AOT-friendly, less reflection — faster cold start and fewer allocations per request.', wrong: { 0: 'Controllers work but add ceremony you do not need for two endpoints.', 2: 'You are exposing REST to a UI; gRPC adds a contract/protoc pipeline you do not need.', 3: 'No real-time need here.' } },
                    { scenario: 'An internal service-to-service API between two .NET services where you control both sides and want streaming + low JSON overhead.', correct: 2, explanation: 'gRPC fits: HTTP/2, protobuf, streaming, typed contracts, built-in deadline/cancellation semantics.', wrong: { 0: 'Controllers add JSON overhead; no streaming primitives.', 1: 'Minimal APIs can do streaming but not the compiled contract of protobuf — gRPC is the designed fit.', 3: 'SignalR is client-realtime, not service-to-service protobuf.' } },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Minimal API with typed binding, validation, and a route group
var api = app.MapGroup("/api/orders");
api.MapGet("/{id:guid}", (Guid id, OrderDb db) =>
    db.Orders.FindAsync(id).Result is { } order ? Results.Ok(order) : Results.NotFound());

api.MapPost("/", async (CreateOrderRequest req, IValidator<CreateOrderRequest> v, OrderSvc svc) =>
{
    var result = await v.ValidateAsync(req);
    if (!result.IsValid) return Results.ValidationProblem(result.ToDictionary());
    return Results.Created($"/api/orders/{req.Id}", await svc.CreateAsync(req));
});

// Modern controller with route + typed routes
[ApiController, Route("api/[controller]")]
public sealed class OrdersController(OrderSvc svc) : ControllerBase
{
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<Order>> Get(Guid id, CancellationToken ct) =>
        (await svc.FindAsync(id, ct)) is { } o ? Ok(o) : NotFound();
}`,
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'Controllers vs Minimal APIs — decide by conventions needed',
                text: 'Controllers shine with: shared base controllers, model binding attributes, action filters, areas, output formatters per action, view/HTML support. Minimal APIs shine with: small services, lower ceremony, fewer reflection assumptions (Native AOT), endpoint filters (IEndpointFilter), route groups, and typed results. The endpoint routing machinery underneath is shared — so routing, auth metadata, OpenAPI and link generation behave the same.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical enterprise service uses controllers for the public API (shared `[ApiController]` conventions, versioning attributes, Swagger comments) plus minimal APIs for health, internal probe endpoints, webhooks and anything added by a different team — all in the same app, coexisting via the same endpoint model. Route groups (`MapGroup("/v1/orders")`) organise versions; endpoint metadata (`[Authorize]`, `ProducesResponseType`, OpenAPI tags) drives both docs and security.',
              },
              {
                type: 'qa',
                question: 'Why must `UseRouting` come before `UseAuthentication`/`UseAuthorization`?',
                answer: 'Auth middleware needs endpoint metadata (allow-anonymous flags, schemes) which only exists after routing picks the endpoint. If routing runs after auth, `[AllowAnonymous]` and endpoint-specific authorisation policies are not consulted.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Endpoint routing = URL+verb → endpoint via a startup-built graph.',
                'Route constraint = `{id:guid}`-style segment filters.',
                'Route group = MapGroup for shared prefix/metadata across endpoints.',
                'RequestDelegate = compiled handler for an endpoint (minimal APIs).',
                'Action invoker = pipeline that runs controller action + filters.',
                'IEndpointFilter = minimal-API-per-endpoint middleware analogue.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Routing builds the endpoint graph once at startup; requests just match against it.',
          'Controllers and minimal APIs share the same endpoint routing machinery.',
          'Minimal APIs are leaner, AOT-friendlier, and support endpoint filters; controllers carry conventions.',
          'UseRouting must precede auth so endpoint metadata is available.',
          'MapGroup lets you share prefix, auth and OpenAPI metadata across endpoints.',
        ],
        terminology: [
          { term: 'Endpoint routing', def: 'Startup-built URL→endpoint matcher (DFA trie)' },
          { term: 'Minimal API', def: 'Fluent MapGet/MapPost handlers with typed request binding' },
          { term: 'Controller', def: 'Class-based ASP.NET Core MVC API surface with filters and binding conventions' },
          { term: 'IEndpointFilter', def: 'Per-endpoint filter in minimal APIs (ASP.NET Core 7+)' },
        ],
        mentalModel:
          'Routing = a lobby directory built once; controllers and minimal APIs are two ways to paste offices onto the same plan.',
        thirtySecondAnswer:
          'Routing builds an endpoint graph at startup from all registered endpoints; UseRouting matches the incoming URL+verb to one endpoint and sets its metadata, then auth middleware reads that metadata, and the endpoint executes. Controllers (MVC) bring class-level conventions, filters, model-binding attributes and views; minimal APIs are terse, AOT-friendly handlers sharing the exact same routing/auth machinery, with route groups and IEndpointFilter for cross-cutting behaviour. Choose controllers when you have heavy shared conventions; minimal APIs for lean, typed, small services — both coexist in one app.',
        interview: [
          {
            kind: 'concept',
            question: 'What is endpoint routing, and why did ASP.NET Core move to it?',
            answer: 'Endpoint routing decouples "which endpoint handles this request" (a startup-built graph, with metadata) from "how it is invoked". Routing now sets endpoint + route values up front, enabling middleware (auth, CORS, rate limiting) to read endpoint metadata, improving perf (trie match) and composability.',
            explanation: 'Architecture evolution knowledge.',
            testing: 'Whether they see routing as a pipeline stage, not URL parsing.',
            commonWrong: 'Treating routing as pure URL parsing.',
          },
          {
            kind: 'concept',
            question: 'What is the difference between controllers and minimal APIs under the hood?',
            answer: 'Controllers compile through MVC: action selection, model binding, filters, formatters — a heavier pipeline with reflection-heavy model binding. Minimal APIs compile a RequestDelegate from the handler with a built-in minimal binding path — lighter, fewer allocations, and easier to AOT. Both register endpoints in the same routing graph and support the same auth/CORS metadata.',
            explanation: 'Implementation difference.',
            testing: 'Whether they know the two paths share routing.',
            commonWrong: 'Thinking minimal APIs are a different routing system.',
          },
          {
            kind: 'concept',
            question: 'What does a route constraint and a route group give you?',
            answer: 'Constraints (`{id:guid}`, `{slug:minLen(3)}`) filter matching by syntax, rejecting non-matching requests before the endpoint runs. MapGroup shares a prefix, auth policy, CORS and OpenAPI metadata across a set of endpoints without repeating attributes.',
            explanation: 'Practical routing features.',
            testing: 'Modern routing features.',
            commonWrong: 'Repeating prefixes/metadata on every endpoint.',
          },
          {
            kind: 'scenario',
            question: 'You need to version an API without breaking clients, in the same app. How would you approach it in 2025 ASP.NET Core?',
            answer: 'MapGroup per version (e.g. `/v1`, `/v2`) with shared metadata, `Asp.Versioning` package for header/query/media-type versioning with both controllers and minimal APIs, OpenAPI docs per version, deprecation headers, and a migration policy that keeps N-1 versions alive.',
            explanation: 'Realistic API versioning.',
            testing: 'Practical API lifecycle design.',
            commonWrong: 'Only doing URL-suffix versioning and forgetting docs.',
          },
          {
            kind: 'scenario',
            question: 'A legacy team insists on controllers for a new small internal service. How do you decide when to actually push back?',
            answer: 'Push back only if the service is small, no shared conventions are needed, and Native AOT/cold-start matters — otherwise controllers are fine and the team is productive. Both live on the same endpoint model, so mixing them in the repo is normal.',
            explanation: 'Pragmatic team-level reasoning.',
            testing: 'Whether they optimise for team productivity over dogma.',
            commonWrong: 'Framing minimal APIs as strictly "modern and better".',
          },
          {
            kind: 'followup',
            question: 'How would OpenAPI be generated for these two surfaces, and what differs?',
            answer: 'The modern stack is Microsoft.AspNetCore.OpenAPI (built-in in .NET 9) or NSwag/Swashbuckle; for controllers it inspects attributes/annotations, for minimal APIs it uses handler parameter types, `Produces`, `TypedResults`, and endpoint metadata. TypedResults gives richer schemas than bare Results.',
            explanation: 'Documentation follow-up.',
            testing: 'Do they know docs generation is endpoint-driven?',
            commonWrong: 'Thinking docs come from XML only.',
          },
        ],
        sources: [
          { label: 'Routing in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/routing' },
          { label: 'Minimal APIs', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis' },
          { label: 'Controllers overview', url: 'https://learn.microsoft.com/en-us/aspnet/core/mvc/controllers/actions' },
        ],
      },
      {
        id: 'dotnet-binding-validation',
        title: 'Model Binding, Validation & Filters',
        priority: 'must',
        minutes: 13,
        summary:
          'Model binding turns request data (route, query, headers, body) into typed parameters; validation runs before your handler via DataAnnotations/FluentValidation; MVC filters wrap the action — all in a pipeline with well-defined places to inject cross-cutting behaviour.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Model binding is the receptionist who turns the visitor’s badge (route/query/body) into a typed form before your office even sees them. Validation is the form-check bouncer who stops incomplete forms at the door. Filters are the corridors you walk through — each can stop the visit, retry it, or stamp a log on the way.',
              },
              {
                type: 'p',
                text: 'Binding sources in priority order (for controllers, `[FromX]` attributes; minimal APIs infer from type/attribute): route, query string, form/body, headers; complex types default to body. Validation runs through DataAnnotations, `IValidatableObject`, or FluentValidation (registered as `IValidator<T>` for minimal APIs), producing 400 with `ValidationProblemDetails` (RFC 7807). **MVC filters** (`IAuthorizationFilter`, `IResourceFilter`, `IActionFilter`, `IExceptionFilter`, `IResultFilter`) wrap the action pipeline; **endpoint filters** (`IEndpointFilter`) do the same for minimal APIs.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Binding → validation → action → result',
                steps: [
                  { title: 'Parameter resolution', detail: 'Model binders per source (`RouteValueProvider`, `QueryStringValueProvider`, `JQueryForm/BinderProvider`, `SystemTextJsonInputFormatter`) read the request; `HttpContext.Items` and DI services don\'t bind — they\'re injected.' },
                  { title: 'Model state / validation', detail: 'Controllers populate ModelState and run `[ApiController]`-triggered automatic 400 before the action body when invalid; minimal APIs call FluentValidation (if wired) or manual check.' },
                  { title: 'Action filters', detail: '`IActionFilter.OnActionExecuting` → action → `OnActionExecuted`; short-circuit happens by setting `Result`. Resource filters wrap even earlier (auth, caching).' },
                  { title: 'Result filters / output', detail: 'Output formatters (JSON, XML) or TypedResults write the response; `IResultFilter` runs just before/after.' },
                  { title: 'Exception filters', detail: 'Catch exceptions from the action/filters, allowing you to map to ProblemDetails without a global middleware — but they don\'t see exceptions raised in filters themselves.' },
                ],
              },
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'Where binding, validation and filters sit',
                props: {
                  root: {
                    name: 'Request',
                    note: 'After middleware chain; before your code runs.',
                    children: [
                      { name: 'Binding', note: 'Route • Query • Body • Headers → typed parameters. Controllers use `[FromX]`; minimal APIs infer by type/attribute.' },
                      { name: 'Validation', note: 'DataAnnotations, IValidatableObject (auto), FluentValidation (IValidator<T>) — 400 with ValidationProblemDetails (RFC 7807).',
                        children: [
                          { name: 'Before action', note: 'In [ApiController], automatic 400 when ModelState invalid — your code never runs.' },
                          { name: 'Manual', note: 'In minimal APIs usually invoked explicitly (Results.ValidationProblem).' },
                        ] },
                      { name: 'Filters', note: 'Authorization → Resource → Action (before/after) → Exception → Result.',
                        children: [
                          { name: 'Authorization filter', note: 'Short-circuits with 401/403 before any binding has run beyond DI resolution.' },
                          { name: 'Resource / Action / Result', note: 'Wrap the action execution — logging, caching, timing.' },
                        ] },
                      { name: 'Action / handler', note: 'Your endpoint code; DI services already injected.' },
                    ],
                  },
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Typed request + DataAnnotations + FluentValidation-friendly shapes
public sealed record CreateOrderRequest
{
    [Required, MaxLength(64)] public string Sku { get; init; } = "";
    [Range(1, 1_000)] public int Qty { get; init; }
    [Range(0.01, 100_000)] public decimal UnitPrice { get; init; }
}

// Minimal API + IEndpointFilter as its filter analogue
public sealed class AuditFilter : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext ctx, EndpointFilterDelegate next)
    {
        var sw = Stopwatch.StartNew();
        var result = await next(ctx);
        Console.WriteLine($"{ctx.HttpContext.Request.Path} took {sw.ElapsedMilliseconds}ms");
        return result;
    }
}`,
              },
              {
                type: 'qa',
                question: 'Why does `[FromBody]` fail on two parameters in a single action?',
                answer: 'There is only one request body, so MVC cannot bind two complex parameters from it — the second needs `[FromQuery]`/`[FromRoute]` or a shared wrapper type. Minimal APIs have the same rule.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Model binder = source-specific typed parameter resolver.',
                'ValidationProblemDetails = RFC 7807 structured 400 response.',
                'IActionFilter = MVC filter wrapping action execution.',
                'IEndpointFilter = minimal-API filter (ASP.NET Core 7+).',
                'TypedResults = Results subtypes that enrich OpenAPI schemas.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Binding sources: route → query → body/headers; complex types default to body.',
          'Validation runs before your handler and yields RFC 7807 ProblemDetails.',
          'MVC filters (authorize → resource → action → exception → result) wrap the action in a known order.',
          'IEndpointFilter is the minimal-API filter analogue.',
          'TypedResults enrich OpenAPI docs — prefer returning them over object.',
        ],
        terminology: [
          { term: 'Model binding', def: 'Request data → typed parameters' },
          { term: 'IActionFilter', def: 'MVC filter with before/after action hooks' },
          { term: 'TypedResults', def: 'Results subtypes that carry OpenAPI metadata' },
          { term: 'ValidationProblemDetails', def: 'RFC 7807 structured validation response' },
        ],
        mentalModel:
          'Binding = receptionist converts the badge; validation = the bouncer; filters = corridors with checkpoints; your action = the office.',
        thirtySecondAnswer:
          'Model binding turns request pieces — route values, query, body, headers — into typed parameters, complex types defaulting to the body. Validation runs before the handler: DataAnnotations or `IValidatableObject` in controllers (with `[ApiController]` auto-400), FluentValidation as `IValidator<T>` in minimal APIs, producing RFC 7807 ValidationProblemDetails. Filters wrap the action: authorize → resource → action → exception → result in MVC; minimal APIs have IEndpointFilter as the analogue. TypedResults annotate OpenAPI and are preferred over plain object returns.',
        interview: [
          {
            kind: 'concept',
            question: 'How does model binding decide where parameters come from?',
            answer: 'Explicit `[FromRoute]`, `[FromQuery]`, `[FromBody]`, `[FromHeader]` win when present. Otherwise simple types default to route, then query; complex types default to the request body (JSON via System.Text.Json). DI services never come from binding — they are injected by type.',
            explanation: 'Core binding rules.',
            testing: 'Whether they know the inference rules rather than guessing.',
            commonWrong: 'Believing headers bind by default.',
          },
          {
            kind: 'concept',
            question: 'What are the MVC filter types and the order they run?',
            answer: 'Authorization → Resource → Action (before/after) → Exception → Result. Authorization short-circuits before binding; Resource wraps everything after auth; Action wraps the method body; Result wraps output formation; Exception catches filter-thrown errors up to its point.',
            explanation: 'Filter pipeline knowledge.',
            testing: 'Do they know the ordering and short-circuit semantics?',
            commonWrong: 'Assuming one filter type handles everything.',
          },
          {
            kind: 'concept',
            question: 'What does `[ApiController]` actually do?',
            answer: 'Enables attribute routing (required), automatic model-state validation returning 400 ValidationProblemDetails before the action, inference of binding sources (FromBody for complex, FromRoute for simple), ProblemDetails for status codes, and `[ProducesResponseType]`-independent conventions for OpenAPI.',
            explanation: 'Convention knowledge.',
            testing: 'Do they know the attribute is a bundle of conventions?',
            commonWrong: 'Thinking [ApiController] only enables routing.',
          },
          {
            kind: 'scenario',
            question: 'You need every request to the /admin endpoints to require a claim and log duration. Two ways to do it, and which do you pick?',
            answer: 'Authorisation: `[Authorize(Policy = "AdminPolicy")]` on the group/controller (or MapGroup().RequireAuthorization(...)); cross-cutting logging: an action filter or endpoint filter on the same group. Prefer endpoint filters/minimal API filters for new code; controllers get action filters (shared across the class) — grouping them in one place instead of per-action.',
            explanation: 'Layering cross-cutting behaviour.',
            testing: 'Whether they choose auth vs filters correctly.',
            commonWrong: 'Placing claim checks inside business code.',
          },
          {
            kind: 'scenario',
            question: 'A PUT accepts an object with ~20 fields; client sends one wrong field type. How does the API respond and how do you make it friendly?',
            answer: 'Binding produces a 400 with ValidationProblemDetails naming the field (System.Text.Json reports it) — improve it by using required/init-only records, DataAnnotations for ranges, and optionally a JSON error customiser; or use FluentValidation for rich messages, but never return the raw deserialiser exception to clients.',
            explanation: 'Production DX.',
            testing: 'Whether they think of client-facing error shape.',
            commonWrong: 'Letting a raw 500 with stack text leak from binding errors.',
          },
          {
            kind: 'followup',
            question: 'How would you replace DataAnnotations with FluentValidation in controller-based APIs, and why would you?',
            answer: 'Register validators with `AddValidatorsFromAssemblyContaining<T>()`, let the pipeline run them via an auto-validation filter or inside the action explicitly; FluentValidation offers composable rules, better async, richer cross-field validation, and reuse outside ASP.NET. DataAnnotations stay fine for simple, attribute-friendly schemas.',
            explanation: 'Validation library trade-off.',
            testing: 'Do they know both ecosystems exist and when each fits?',
            commonWrong: 'Assuming FluentValidation replaces everything, including minimal-API built-in binding validations.',
          },
        ],
        sources: [
          { label: 'Model binding in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/mvc/models/model-binding' },
          { label: 'Filters in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/mvc/controllers/filters' },
          { label: 'Minimal API filters', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/min-api-filters' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m6',
    title: 'Middleware & DI',
    blurb: 'The pipeline chain and the lifetimes it serves — where requests flow, and where singleton-captured scoped dependencies quietly corrupt state.',
    lessons: [
      {
        id: 'dotnet-middleware',
        title: 'Middleware Pipeline & Request Lifecycle',
        priority: 'must',
        minutes: 16,
        summary:
          'The pipeline is an ordered chain of delegates — each one calls next() (or not). UseMiddleware, conventions, short-circuiting, Use/UseWhen/Map branch semantics, and the canonical order (exception → HTTPS → routing → CORS → auth → endpoints) are daily work.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'The pipeline is an airport security queue: each stall (middleware) examines the passenger and either passes them to the next stall (await _next(ctx)) or stops them (a short-circuit that never calls next). The final stall hands them to their gate (the endpoint), and any post-processing happens as they walk back out through the same stalls in reverse.',
              },
              {
                type: 'p',
                text: 'Middleware are `RequestDelegate` delegates composed into a pipeline: `RequestDelegate next(HttpContext) => ...`. `app.Use(cb)` registers an inline one, `app.UseMiddleware<T>()` a class-based one, `app.UseWhen(ctx => ..., b => ...)` branches the pipeline for a subset of requests, `app.Map("/x", ...)` or `app.MapGroup` builds a sub-pipeline entirely. Order is semantic. Anything after `app.MapX` endpoint registration runs only for requests that did not short-circuit earlier.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Anatomy of the pipeline',
                steps: [
                  { title: 'Composition', detail: 'Each Use call wraps a delegate around the previous one — the final delegate is what Kestrel invokes per request. It is a nested function call, not a list to iterate; the call stack *is* the pipeline.' },
                  { title: 'Standard order', detail: 'ExceptionHandler/DeveloperExceptionPage → HTTPS redirect/HSTS → StaticFiles (short-circuits static) → ForwardedHeaders → Routing → CORS → Authentication → Authorization → RateLimiter/OutputCaching → Custom → Endpoints.' },
                  { title: 'Class-based conventions', detail: 'A class middleware has a ctor taking `RequestDelegate next` (first param), an `InvokeAsync(HttpContext, ...)` method, and optional DI services injected by type. It is instantiated once per app — **singleton-scoped constructor injection**, per-request injection only via InvokeAsync parameters.' },
                  { title: 'Short-circuiting', detail: 'A middleware that does not call next() stops the pipeline (e.g. auth failing returns 401). Anything after never runs. Post-middleware code (after `await next`) sees the response when it flows back — use it to modify headers but not if the response has started.' },
                  { title: 'Exception handling', detail: 'DeveloperExceptionPage in dev; UseExceptionHandler (IExceptionHandler in .NET 8+) in prod — it must be FIRST so it can catch pipeline-wide exceptions and write a ProblemDetails response.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'A request through the middleware chain',
                props: {
                  steps: [
                    { node: 'ExceptionHandling', packet: 'catch-all', narration: 'First — catches anything thrown downstream', detail: 'Wraps the whole pipeline; without it an unhandled error escapes as a raw 500 without a structured body.' },
                    { node: 'Https/HSTS', packet: 'redirect', narration: 'Enforces scheme', detail: 'In production only; redirects are invisible to clients without proper cache headers.' },
                    { node: 'Routing', packet: 'endpoint match', narration: 'Determines the endpoint', detail: 'After this, endpoint metadata (auth policies, CORS, rate-limit) is available to later middleware.' },
                    { node: 'CORS', packet: 'preflight short-circuit', narration: 'Handles preflight or sets CORS headers', detail: 'Preflight OPTIONS requests short-circuit here and never reach the endpoint.' },
                    { node: 'AuthN + AuthZ', packet: '401/403', narration: 'Authenticates, then authorises against endpoint metadata', detail: 'Failing authorisation short-circuits; the endpoint never runs.' },
                    { node: 'Endpoint', packet: 'response', narration: 'Endpoint delegates write the response', detail: 'The response flows back out through CORS/HSTS/etc for any outgoing processing.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Custom class-based middleware — DI-aware constructor happens ONCE per app
public sealed class RequestTimingMiddleware(RequestDelegate next, ILogger<RequestTimingMiddleware> logger)
{
    // Scoped services must come as InvokeAsync parameters, not ctor!
    public async Task InvokeAsync(HttpContext ctx, ICurrentUserService currentUser)
    {
        var sw = Stopwatch.StartNew();
        try { await next(ctx); }
        finally { logger.LogInformation("{Path} -> {Status} in {Ms}ms", ctx.Request.Path, ctx.Response.StatusCode, sw.ElapsedMilliseconds); }
    }
}
app.UseMiddleware<RequestTimingMiddleware>();

// Inline + branching
app.UseWhen(c => c.Request.Path.StartsWithSegments("/api"), branch => branch.UseMiddleware<ApiMetrics>());
app.Map("/health", healthApp => healthApp.MapGet("/", () => "ok"));`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The singleton-middleware trap',
                text: 'Class middleware is constructed once per app. If the constructor takes a scoped service (e.g. a DbContext) the container resolves a scoped instance at startup and reuses it for the process — effectively a captured-dependency bug. Fix: inject scoped services as InvokeAsync parameters; keep the constructor to singleton-safe dependencies only.',
              },
              {
                type: 'qa',
                question: 'Why must `UseRouting` come before `UseAuthentication` in ASP.NET Core?',
                answer: 'Auth middleware reads endpoint metadata (allow-anonymous flags, schemes, policies), which only exists after routing has selected an endpoint. Wrong order silently disables endpoint-specific auth.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical Program.cs pipeline in production: `UseExceptionHandler(IExceptionHandler)` → `UseHsts` → `UseHttpsRedirection` → `UseForwardedHeaders` → `UseSerilogRequestLogging` → `UseRouting` → `UseCors` → `UseAuthentication` → `UseAuthorization` → `UseRateLimiter` → custom tenant middleware (resolves tenant from header, sets a scoped ambient service) → `MapControllers`/`MapGroup`. The tenant middleware demonstrates the InvokeAsync-parameter rule: it takes `ITenantContext` as a parameter so each request gets a fresh scope instance.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Middleware = RequestDelegate in a composed chain.',
                'Short-circuit = not calling next, ending the pipeline.',
                'UseWhen / Map = conditional branch / sub-pipeline composition.',
                'InvokeAsync parameter injection = per-request DI resolution inside class middleware.',
                'IExceptionHandler = structured global exception handling abstraction (.NET 8+).',
              ] },
            ],
          },
        ],
        takeaways: [
          'The pipeline is a composition of delegates — the call stack itself is the order.',
          'Order is semantic: exception handling first, routing before auth.',
          'Class middleware is constructed once per app — inject scoped services via InvokeAsync parameters.',
          'Short-circuiting ends the pipeline; code after `await next` sees the response flowing back.',
          'UseWhen/Map build conditional branches and sub-pipelines.',
        ],
        terminology: [
          { term: 'RequestDelegate', def: 'Func<HttpContext, Task> that composes to form the pipeline' },
          { term: 'Short-circuit', def: 'Stopping the pipeline by not invoking next' },
          { term: 'IExceptionHandler', def: 'Central exception handler abstraction (.NET 8+)' },
          { term: 'InvokeAsync injection', def: 'Per-request DI resolution via method parameters' },
        ],
        mentalModel:
          'Airport security: stalls inspect and pass on or stop; your endpoint is the gate; anything logged/stamped on the way out happens as you walk back through the same stalls.',
        thirtySecondAnswer:
          'ASP.NET Core middleware is a chain of RequestDelegates composed at startup; each delegate awaits `next(context)` to pass downstream, and not calling next short-circuits the pipeline. Order matters: exception handling sits first, routing before auth so endpoint metadata is available, CORS before auth for preflight. Class-based middleware is constructed once per app, so scoped services must be injected as InvokeAsync parameters, not through the constructor — that single rule prevents the classic singleton-captured-deps bug. UseWhen/Map branch the pipeline for subsets of requests.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through the canonical middleware order and why each position matters.',
            answer: 'ExceptionHandler first (catches everything), HSTS/HTTPS redirection, StaticFiles (short-circuits static content early), ForwardedHeaders, Routing, CORS, Authentication, Authorization, RateLimiter/OutputCaching, custom, endpoints. Out of order you get: unhandled 500s without ProblemDetails, wrong client IP/scheme, auth policies not applied, or static files re-authenticated needlessly.',
            explanation: 'Deep pipeline knowledge.',
            testing: 'Whether they can reason about order, not just recite it.',
            commonWrong: 'Putting auth before routing, which silently breaks endpoint-based policies.',
          },
          {
            kind: 'concept',
            question: 'How does DI interact with class-based middleware?',
            answer: 'Constructor injection happens once at app startup — singleton-scoped. Scoped or transitive dependencies must be injected via InvokeAsync parameters where ASP.NET Core creates a per-request scope for middleware. Injecting scoped services in the constructor is a captured-dependency bug.',
            explanation: 'DI + middleware interplay.',
            testing: 'Whether they know the constructor is startup-only.',
            commonWrong: 'Injecting a DbContext into middleware constructor and assuming per-request lifetime.',
          },
          {
            kind: 'concept',
            question: 'What is the difference between Use, UseWhen, Map and Run?',
            answer: 'Use: adds inline middleware that can call next. UseWhen: branches conditionally — only matching requests go through the branch, then rejoin. Map: terminates in a sub-app (its own pipeline, no rejoining). MapWhen: conditional Map. Run: terminal, no next.',
            explanation: 'Composition primitives.',
            testing: 'Whether they know Map terminates the pipeline.',
            commonWrong: 'Confusing UseWhen (rejoins) with Map (terminal).',
          },
          {
            kind: 'scenario',
            question: 'A middleware reads the user id from the token and stores it in a private field for later use. What is wrong, and how do you fix it?',
            answer: 'Class middleware is a singleton: the field becomes shared global state across all concurrent requests — a race and data-bleed bug. Store per-request state in HttpContext.Items, in a scoped service injected via InvokeAsync parameter, or in AsyncLocal (ambient) patterns.',
            explanation: 'The most common middleware bug.',
            testing: 'Whether they spot the concurrency hazard immediately.',
            commonWrong: 'Making the middleware scoped "to fix it" — the registration model still constructs it once per app.',
          },
          {
            kind: 'scenario',
            question: 'An endpoint returns 500 with no structured body under load. What middleware-related fixes do you make?',
            answer: 'Ensure UseExceptionHandler (or IExceptionHandler) is registered first, map exceptions to ProblemDetails, add a correlation-id/scope so logs carry the request, add request logging middleware, and ensure the response body writes after the exception handler has committed — so a half-written response is not what the client sees.',
            explanation: 'Operational pipeline debugging.',
            testing: 'Whether they reach for the pipeline, not the endpoint code.',
            commonWrong: 'Adding try/catch to every controller action.',
          },
          {
            kind: 'followup',
            question: 'When would you choose an endpoint filter instead of middleware, and vice versa?',
            answer: 'Middleware sees all requests (cross-cutting infra like logging, CORS, auth); endpoint filters see selected endpoints and can read/rebind arguments, short-circuit per endpoint, and are cheaper to reason about for business-level concerns (validation, feature flags per route). Choose middleware for transport-level concerns and filters for endpoint semantics.',
            explanation: 'Design decision follow-up.',
            testing: 'Whether they can place code at the right layer.',
            commonWrong: 'Using endpoint filters for global concerns, or middleware for one route.',
          },
        ],
        sources: [
          { label: 'Middleware in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/' },
          { label: 'Write custom middleware', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/write' },
          { label: 'IExceptionHandler (.NET 8+)', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling' },
        ],
      },
      {
        id: 'dotnet-di-lifetimes',
        title: 'DI Lifetimes & Captured-Dependency Bugs',
        priority: 'must',
        minutes: 18,
        summary:
          'Singleton, scoped, transient — the entire discipline of DI in .NET is knowing who owns that instance, when it is disposed, and what happens when a longer-lived component captures a shorter-lived one.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'The container is a hotel: singletons occupy permanent staff apartments, scoped instances are cleaned and rewired for each guest (each request), transients are room-service trays. A staff apartment that keeps a tray from a previous guest is the classic captured-dependency bug.',
              },
              {
                type: 'p',
                text: 'Lifetimes: **singleton** (one instance per container — disposed at app shutdown), **scoped** (per scope: per HTTP request, per unit-of-work, per hosted-service iteration), **transient** (new each resolution; disposed when its scope disposes). Captured-dependency bugs arise when a longer-lived component resolves or captures a shorter-lived one: a singleton taking a `DbContext` (scoped) becomes one shared DbContext (thread-unsafe, stale change tracker); a scoped taking a transient is fine but still one instance per scope. ASP.NET Core validates this pattern only if `ValidateScopes`/`ValidateOnBuild` is on.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Lifetime resolution mechanics',
                steps: [
                  { title: 'Container build', detail: '`builder.Build()` walks the IServiceCollection and compiles a resolver: singleton deps are created lazily at the ServiceProvider level, scoped at each IServiceScope, transient at each call.' },
                  { title: 'Request scope', detail: 'Kestrel/middleware creates an IServiceScope per HTTP request — DI-scoped services (DbContext, repositories, unit of work) live for that scope and dispose when it ends.' },
                  { title: 'Capture hazard', detail: 'If a singleton takes a scoped service, the container either throws (ValidateScopes) or, more typically, resolves it once within the root scope and reuses it for every request — leaking state across users. This is the classic captured-dependency bug.' },
                  { title: 'Captured dependency disposal', detail: 'Disposal is scope-based: scoped instances dispose with the request scope, singletons at app shutdown, transient with the scope that resolved them. A long-lived service holding a shorter-lived instance keeps it alive past its intended lifecycle — and it will not be disposed.' },
                  { title: 'Keyed services (.NET 8+)', detail: '`[FromKeyedServices("name")]` and `AddKeyedSingleton/Scoped/Transient` let you register multiple implementations of one contract — resolved explicitly, useful for strategy patterns where type-based registration is ambiguous.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'DI resolution across lifetimes',
                props: {
                  steps: [
                    { node: 'container built', packet: 'ServiceProvider', narration: 'Graph compiled; nothing instantiated yet', detail: 'Singletons are lazy; they will resolve the first time something asks — and cache for the container lifetime.' },
                    { node: 'request arrives', packet: 'IServiceScope', narration: 'Middleware creates a scope per request', detail: 'DbContext, repositories, per-request ambient state live in this scope and dispose when it ends.' },
                    { node: 'controller ctor', packet: 'resolve deps', narration: 'Scoped deps come from the request scope; singleton from the root', detail: 'Same registration, different location — the lifetime decides which cache serves the dependency.' },
                    { node: 'singleton svc captured DbContext', packet: 'BUG', narration: 'One DbContext shared by all requests', detail: 'Cross-request state bleed, thread-safety errors (EF Core DbContext is not thread-safe), stale change tracker. ValidateScopes surfaces this as an exception at startup.' },
                  ],
                },
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Which lifetime should this be?',
                props: {
                  options: ['Singleton', 'Scoped', 'Transient', 'Keyed service'],
                  scenarios: [
                    { scenario: 'A hosted service needs a DbContext per message processed in its loop.', correct: 1, explanation: 'Create a scope (IServiceScopeFactory.CreateScope) per message, resolve DbContext from that scope, dispose after. Scoping per iteration is exactly the pattern for background workers.', wrong: { 0: 'Singleton DbContext is not thread-safe and holds the change tracker across messages.', 2: 'Transient does not fix it — the hosted service is a singleton and would still resolve from the root scope unless you create scopes.', 3: 'Keyed services solve "which implementation", not the lifetime problem.' } },
                    { scenario: 'A pricing calculator with no state, no dependencies, thread-safe.', correct: 0, explanation: 'Singleton: stateless and thread-safe is the singleton sweet spot — one instance for the whole app.', wrong: { 1: 'Scoped is fine but pointless; it adds per-request allocation.', 2: 'Transient is safe but wasteful for a stateless calculator.', 3: 'Keyed services are for choosing between implementations, not lifetimes.' } },
                    { scenario: 'A repository that must be disposed at the end of each HTTP request and owns a UoW and DbContext.', correct: 1, explanation: 'Scoped: per-request lifetime matches disposal semantics; the container disposes it when the scope ends.', wrong: { 0: 'Singleton keeps state across requests and its disposal is at shutdown — wrong granularity.', 2: 'Transient is disposed when its owning scope ends — which is the request scope, but you get a NEW DbContext/UoW for every resolution; a per-request UoW is usually the desired semantic.', 3: 'Keyed services do not change lifetime.' } },
                    { scenario: 'You need both a "production" and a "sandbox" implementation of IPaymentGateway in the same app.', correct: 3, explanation: 'Keyed services (.NET 8+) register both under different keys; consumers use [FromKeyedServices("sandbox")] or GetRequiredKeyedService.', wrong: { 0: 'Two singletons of the same interface still leaves ambiguity at resolution.', 1: 'Scoped duplicates the problem per scope.', 2: 'Transient likewise; you need a key or factory.' } },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Captured-dependency bug: singleton holds a scoped DbContext
services.AddSingleton<CacheWarmer>();            // ctor takes AppDbContext -> BUG

// Fix: factory + scope per iteration
public sealed class CacheWarmer(IServiceScopeFactory scopes, ILogger<CacheWarmer> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var s = scopes.CreateScope();
        var db = s.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Orders.ToListAsync(ct);           // safe: fresh scope, disposed at end
    }
}

// Validate at startup rather than discovering in production
builder.Host.UseDefaultServiceProvider(o => { o.ValidateScopes = true; o.ValidateOnBuild = true; });

// Keyed services (.NET 8+)
services.AddKeyedScoped<IPaymentGateway, StripeGateway>("stripe");
services.AddKeyedScoped<IPaymentGateway, SandboxGateway>("sandbox");
app.MapPost("/pay", ([FromKeyedServices("sandbox")] IPaymentGateway gw) => gw.ChargeAsync(...));`,
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical service: DbContext, `IRepository<T>`, `IUnitOfWork`, `ICurrentUser` scoped; HttpClientFactory typed clients, Polly-resilient handlers, `IMemoryCache` singleton; repositories that take the scoped DbContext but no extra state; background services consuming from a queue resolve `IServiceScopeFactory` so each message gets fresh scoped services. The team runs `ValidateScopes` and `ValidateOnBuild` and their CI catches captured-dependency bugs before production.',
              },
              {
                type: 'qa',
                question: 'When is a transient actually created and disposed?',
                answer: 'A new instance per resolution call; it is disposed when its owner scope disposes. A transient injected into a singleton effectively becomes singleton-owned — captured, not per-resolution. Use a factory when you need many.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Singleton / Scoped / Transient = container-wide / per-scope / per-resolution lifetimes.',
                'Captured dependency = longer-lived component holding a shorter-lived instance.',
                'IServiceScopeFactory = manual scope creation for workers/middleware.',
                'ValidateScopes / ValidateOnBuild = container checks surfacing lifetime violations.',
                'Keyed services (.NET 8+) = multiple registered implementations per contract.',
                'IServiceProvider = the container; scopeServiceProvider = per-scope view.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Singleton = one instance per container; scoped = per scope (request/iteration); transient = per resolution.',
          'Capturing a shorter-lived dependency in a longer-lived component is the classic DI bug.',
          'ValidateScopes + ValidateOnBuild catch captured dependencies at startup, not in production.',
          'Scoped-in-background-work pattern: IServiceScopeFactory.CreateScope per unit of work.',
          'Keyed services (.NET 8+) give explicit multiple implementations of one contract.',
        ],
        terminology: [
          { term: 'Lifetime', def: 'Who owns an instance and when it is disposed' },
          { term: 'Captured dependency', def: 'Long-lived component holding a short-lived instance' },
          { term: 'IServiceScopeFactory', def: 'Creates child scopes manually (for workers, middleware)' },
          { term: 'Keyed service', def: '.NET 8+ registration variant selecting implementations by key' },
        ],
        mentalModel:
          'Hotel: singleton apartments, scoped per-guest rooms, transient room-service trays. Staff apartments that keep a previous guest’s tray = captured-dependency bug.',
        thirtySecondAnswer:
          'Singleton is one instance per container, disposed at shutdown; scoped is one instance per DI scope — per HTTP request, or per explicit scope you create; transient is a fresh instance per resolution, disposed with its owning scope. The entire bug family comes from a longer-lived component capturing a shorter-lived one: a singleton DbContext is not thread-safe and bleeds per-request state, a scoped capturing a transient just gets one instance per scope. Fix pattern is IServiceScopeFactory.CreateScope for background work, and enabling ValidateScopes + ValidateOnBuild to surface violations at startup rather than in production. Keyed services (.NET 8+) handle multiple implementations of one contract.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain singleton vs scoped vs transient, and when each is the right choice.',
            answer: 'Singleton for stateless/thread-safe shared infra (memory cache, options, config); scoped for per-request work (DbContext, repositories, UoW, ICurrentUser); transient for cheap per-resolution services. Correctness rule: a longer lifetime may only depend on same or shorter lifetimes; the reverse is a captured-dependency bug.',
            explanation: 'The core DI question.',
            testing: 'Whether they reason from lifetimes, not habit.',
            commonWrong: 'Calling everything scoped or everything singleton.',
          },
          {
            kind: 'concept',
            question: 'What is a captured dependency bug and how does ASP.NET Core surface it?',
            answer: 'A longer-lived component (singleton, hosted service, class middleware) resolves or accepts a shorter-lived service (scoped DbContext), so the container effectively promotes it to singleton lifetime — shared mutable state, thread-safety bugs, cross-request bleed. ValidateScopes/ValidateOnBuild throws at startup; without it, you find it in runtime errors or with a debugger.',
            explanation: 'The most-cited DI bug.',
            testing: 'Whether they know the exact violation pattern.',
            commonWrong: 'Confusing captured dependency with "circular dependency".',
          },
          {
            kind: 'concept',
            question: 'Why does ASP.NET Core create a DI scope per request, and what is disposed at that boundary?',
            answer: 'The request scope lets scoped services (DbContext, repositories) live and dispose together at the end of the request; middleware and endpoint resolution happen inside that scope. Disposing the scope disposes every IDisposable/IAsyncDisposable created inside it — including transient ones resolved from it.',
            explanation: 'Disposal semantics.',
            testing: 'Whether they know who disposes what and when.',
            commonWrong: 'Thinking transient is disposed immediately after use or by the GC.',
          },
          {
            kind: 'scenario',
            question: 'A background worker consuming a queue resolves IOrderService (scoped) once in its constructor and reuses it for every message. What breaks, and how do you fix it?',
            answer: 'OrderService and its DbContext become singleton-lived: stale change tracker, thread-safety errors under concurrent processing, and per-request (per-message) isolation is lost. Fix: inject IServiceScopeFactory, create a scope per message, resolve services from that scope, dispose the scope; also consider a Polly retry if processing is long-running.',
            explanation: 'The classic DI bug in background work.',
            testing: 'Whether they can diagnose the lifecycle bug in code.',
            commonWrong: 'Making IOrderService transient (still captured by the singleton) or DbContext "thread-safe" (it is not).',
          },
          {
            kind: 'scenario',
            question: 'In production you see intermittent "A second operation started on this context before previous completed". What does this usually mean, and how do you fix it?',
            answer: 'The same DbContext instance is being used concurrently — typically because some singleton or static service (cache warmer, middleware, hub, task) captured it, or parallel awaits within one request (Task.WhenAll with two awaited queries on the same context). Fix by scoping correctly per unit of work or serialising awaits within a single request.',
            explanation: 'Extremely common DbContext lifetime failure.',
            testing: 'Whether they can map symptom to lifetime bug.',
            commonWrong: 'Adding locks around DbContext calls (masks the bug, kills concurrency).',
          },
          {
            kind: 'followup',
            question: 'When would you use a keyed service vs a factory?',
            answer: 'Keyed services are the .NET 8+ way to register multiple implementations of one contract and request a specific one by key — clean and DI-native. Factories (IDbConnectionFactory, IPaymentGatewayFactory) shine when you need dynamic selection at runtime, construction with parameters, or to avoid lifetime coupling. Both are valid; prefer keys for static, DI-time selection.',
            explanation: 'Follow-up on modern DI.',
            testing: 'Whether they know .NET 8+ keyed services.',
            commonWrong: 'Believing you must always hand-roll a factory.',
          },
        ],
        sources: [
          { label: 'Dependency injection lifetimes', url: 'https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection' },
          { label: 'Scoped services in background work', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/host/hosted-services' },
          { label: 'Keyed services (.NET 8)', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/dependency-injection' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m7',
 title: 'EF Core',
    blurb: 'DbContext lifecycle, the change tracker, loading strategies, transactions, migrations and concurrency — where your data layer decisions become bugs.',
    lessons: [
      {
        id: 'dotnet-efcore-context',
        title: 'DbContext Lifecycle & Change Tracking',
        priority: 'must',
        minutes: 18,
        summary:
          'DbContext is a unit of work: scoped per request, with a change tracker that is the reason SaveChanges does the right thing — and the reason you must AsNoTracking for reads. Know the tracked-vs-untracked pipeline and most EF Core surprises evaporate.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'DbContext is a shopping trolley: you put products in, the tracker remembers what you added, modified or removed, and SaveChanges is the checkout — one transaction that commits everything. A tracked entity is a trolley item; AsNoTracking is window-shopping: look, don\'t register, walk away with plain data.',
              },
              {
                type: 'p',
                text: 'A **DbContext** is a unit of work holding a change tracker, identity map and connection. Scoped per request (or per explicit scope). The change tracker records added/modified/deleted/unchanged entities; `SaveChanges`/`SaveChangesAsync` computes a change set, generates SQL, and commits in a transaction. `AsNoTracking` skips tracking — massive perf win and required for read-only projections; it also means returned entities are NOT attached (SaveChanges won\'t update them). `Attach`, `Update`, `Entry(...).State` are for re-tracking external instances.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'One request with EF Core',
                steps: [
                  { title: 'Scope opens', detail: 'Middleware creates an IServiceScope; DbContext is created with an opened-on-demand connection from the pool.' },
                  { title: 'Query', detail: 'LINQ translates to SQL, materialises entities. With tracking, the identity map reuses existing tracked instances when keys match — so two loads of same row are the same object; AsNoTracking skips this.' },
                  { title: 'Mutate', detail: 'Change detection is by the change tracker hooking property setters (proxies/snapshot): modifications are recorded as the entity mutates, not at SaveChanges time.' },
                  { title: 'SaveChanges', detail: 'Detects/collects diffs, uses an internal model-aware insert/delete/update generator; wrapped in a single transaction (or joins the ambient one); executes batched (up to batches of 1000-2000 depending on provider).' },
                  { title: 'Scope disposes', detail: 'Change tracker and connection return to the pool; tracked entities are gone — holding an entity after the request ends is fine only if you no longer expect tracking.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'The EF Core pipeline per request',
                props: {
                  steps: [
                    { node: 'scope opens', packet: 'DbContext', narration: 'DbContext resolved per request', detail: 'Connection is lazy-opened; DbContextPooling may reuse the instance, wiping the change tracker.' },
                    { node: 'query executes', packet: 'SQL', narration: 'LINQ → SQL → materialise entities', detail: 'Entity materialisation allocates new rows into tracked instances or new untracked ones.' },
                    { node: 'change tracker', packet: 'EntityState', narration: 'Added / Modified / Deleted / Unchanged recorded', detail: 'Detection uses property snapshot comparison; a tracked entity\'s property changes register automatically.' },
                    { node: 'SaveChangesAsync', packet: 'transaction', narration: 'Diff → SQL batches → single tx', detail: 'Failure rolls back the whole batch; retry strategies (EnableRetryOnFailure) apply per-command unless wrapped explicitly.' },
                    { node: 'scope ends', packet: 'dispose', narration: 'Change tracker & connection released', detail: 'With DbContext pooling the instance is reused but its state resets; keeping refs to entities after the scope is fine only for untracked copies.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Scoped per request (default in ASP.NET Core)
builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(cs));

// Read-only query — no tracking, no identity map
var summaries = await db.Orders
    .AsNoTracking()
    .Where(o => o.CreatedAt >= today)
    .Select(o => new OrderSummary(o.Id, o.Total, o.Customer.Name))
    .ToListAsync(ct);

// Attach an external instance (known key) to update without a read
var detached = new Order { Id = id, Total = 99m };
db.Attach(detached);                      // Unchanged
db.Entry(detached).Property(x => x.Total).IsModified = true;
await db.SaveChangesAsync(ct);

// Pooled context — high-throughput services
builder.Services.AddDbContextPool<AppDbContext>(o =>
    o.UseNpgsql(cs).EnableSensitiveDataLogging(false), poolSize: 64);`,
              },
              {
                type: 'qa',
                question: 'Why does AsNoTracking make reads dramatically faster?',
                answer: 'The change tracker is skipped — no identity map bookkeeping, no snapshot allocation per entity, no proxy/snapshot overhead, and fewer allocations for the GC. For large result sets it can halve CPU and memory. Use it for anything you never plan to save.',
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'DbContext is not thread-safe',
                text: 'Two concurrent awaited operations on the same context instance (e.g. Task.WhenAll of two queries) throw "A second operation started on this context before a previous operation completed". The fix is scope discipline or two separate contexts, not locking.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical service keeps one DbContext per request for any command path (tracking needed) and uses AsNoTracking + .Select projections for read endpoints, often without DbContext pooling when scoped DbContexts are cheap; large read-heavy services adopt pooling to amortise construction. Change tracking bug of the week: a detached entity returned from a query in an earlier request was mutated and saved — because it was actually tracked in a shared context somewhere. Tracking, or the lack of it, is the root cause team leads investigate first.',
              },
              {
                type: 'qa',
                question: 'What does the identity map do and why does it matter?',
                answer: 'Within one DbContext, two queries for the same key return the same object instance — it prevents duplicate work and surprises you into thinking they are separate entities. AsNoTracking disables it: you would get two different instances, intentionally.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Unit of work = DbContext: groups changes into a single transactional save.',
                'Change tracker = records entity states during the DbContext lifetime.',
                'Identity map = per-context dictionary key → instance.',
                'AsNoTracking = read-only query mode, no tracker bookkeeping.',
                'DbContext pooling = reuse of a DbContext instance pool (change tracker reset).',
                'SaveChanges = compiles tracked diffs to SQL inside one transaction.',
              ] },
            ],
          },
        ],
        takeaways: [
          'DbContext is a unit of work: scoped per request, one transaction per SaveChanges.',
          'The change tracker is where mutation is recorded; it is the reason SaveChanges knows what to do.',
          'AsNoTracking removes tracking overhead — default for read endpoints.',
          'DbContext is not thread-safe: never await two queries on the same context concurrently.',
          'Pooling reuses contexts but resets the change tracker; Attach/Update re-track external instances.',
        ],
        terminology: [
          { term: 'DbContext', def: 'Unit of work wrapping the change tracker and connection' },
          { term: 'Change tracker', def: 'Records added/modified/deleted/unchanged entities' },
          { term: 'Identity map', def: 'Per-context key→entity dictionary' },
          { term: 'AsNoTracking', def: 'Skip change tracking for queries' },
          { term: 'DbContext pooling', def: 'Reusable DbContext instances with reset state' },
        ],
        mentalModel:
          'DbContext = shopping trolley with a tracker: SaveChanges is checkout; AsNoTracking is window-shopping — no registration in the trolley.',
        thirtySecondAnswer:
          'EF Core’s DbContext is a unit of work: usually scoped to the HTTP request, holding a change tracker and identity map. Mutations are recorded as they happen — added/modified/deleted/unchanged entity states — and SaveChanges computes a change set, generates batched SQL, and commits inside one transaction. AsNoTracking skips the tracker entirely: fewer allocations, faster reads, and required for projections and read endpoints, but the returned entities are not attached so SaveChanges will not update them. DbContext is not thread-safe — never await two queries on one context — so scope discipline per request or per background-work unit is the rule.',
        interview: [
          {
            kind: 'concept',
            question: 'What does the DbContext change tracker actually do?',
            answer: 'Tracks entity states across the context lifetime: Added, Modified, Deleted, Unchanged, Detached. It uses property snapshots/proxies to detect changes, maintains an identity map so a key is one object, and generates the change set SaveChanges translates to SQL — all in one transaction.',
            explanation: 'Core EF Core question.',
            testing: 'Whether they understand why SaveChanges works and what tracking costs.',
            commonWrong: 'Thinking SaveChanges inspects the database or that tracked entities are "the same as DB rows".',
          },
          {
            kind: 'concept',
            question: 'When should you use AsNoTracking, and what are the trade-offs?',
            answer: 'Use for read-only endpoints, projections, large result sets — no identity map, no snapshot allocation, significantly faster and less GC pressure. Trade-off: returning tracked entities cannot happen (identity map skipped), so you cannot modify and SaveChanges them without Attach/Update, and you may get duplicate instances for the same key.',
            explanation: 'Read vs write path difference.',
            testing: 'Do they know the trade-offs, not just "it is faster"?',
            commonWrong: 'Thinking AsNoTracking changes the SQL or disables caching.',
          },
          {
            kind: 'concept',
            question: 'Why is DbContext not thread-safe, and what does that mean in practice?',
            answer: 'It holds a single connection/command state and a change tracker designed for sequential use. Two concurrent awaiteds on the same context throw; fixes are per-request or per-work scopes, or two separate context instances for parallel work. Never add locks around context calls as a "fix".',
            explanation: 'Very common production error.',
            testing: 'Do they know the concrete error and correct fix?',
            commonWrong: 'Adding a lock (masks the bug and kills concurrency) or making it a singleton.',
          },
          {
            kind: 'scenario',
            question: 'Your read endpoint loads 5,000 rows and takes 800ms with huge memory. What EF Core levers do you pull?',
            answer: 'AsNoTracking, .Select projection to only needed columns (avoid materialising the graph), avoid Include unless you need them, consider streaming/AsAsyncEnumerable or pagination, check for missing indexes by looking at the generated SQL, and consider Dapper/FrozenDictionary for a static lookup. Measure with `ToQueryString()`.',
            explanation: 'Real read-path optimisation.',
            testing: 'Do they optimise from the data access, not the infrastructure.',
            commonWrong: 'Reaching for caching before fixing the N+1 or projection.',
          },
          {
            kind: 'scenario',
            question: 'A detached entity modified in one place seems to overwrite values from a previous request. What is happening?',
            answer: 'Tracked entities within a request scope are shared via the identity map — mutating one mutates the same instance other code sees. If a shared/singleton context is involved (or a scoped one held across requests), the same tracker bleeds state across requests. Fix by ensuring per-request/no-shared contexts, and using AsNoTracking for read paths that must never track.',
            explanation: 'Subtle tracking bug.',
            testing: 'Whether they can connect identity map to cross-request bleed.',
            commonWrong: 'Blaming "EF caching" without identifying the identity map / scope issue.',
          },
          {
            kind: 'followup',
            question: 'When would you use AddDbContextPool and what does it change?',
            answer: 'For high-throughput apps: context construction is amortised because instances are reused (change tracker reset on release). You must keep DbContext stateless (no per-instance mutable dependencies other than the options), and constructor injection still works but instances are pooled — a common misconception is that pooling is free; it is not if your DbContext has per-instance heavy services.',
            explanation: 'Follow-up on pooling.',
            testing: 'Do they know what pooling does and does not reset?',
            commonWrong: 'Assuming pooled DbContexts "remember" prior requests or that pooling is always better.',
          },
        ],
        sources: [
          { label: 'Change tracking in EF Core', url: 'https://learn.microsoft.com/en-us/ef/core/change-tracking/' },
          { label: 'DbContext lifecycle, config, initialization', url: 'https://learn.microsoft.com/en-us/ef/core/dbcontext-configuration/' },
          { label: 'No-tracking queries', url: 'https://learn.microsoft.com/en-us/ef/core/querying/tracking' },
        ],
      },
      {
        id: 'dotnet-efcore-loading',
        title: 'Loading Strategies & the N+1 Problem',
        priority: 'must',
        minutes: 15,
        summary:
          'Eager (`Include`), lazy (`reference.LoadAsync` with lazy-loading proxies), explicit — and the killer: N+1, where a loop of tracked child loads becomes N round-trips. Projections and split queries are the modern fixes.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Loading related data is like ordering at a restaurant: eager is the fixed combo (everything on one plate), explicit is ordering à la carte when you need it, and lazy is the waiter running to the kitchen for every side dish you mention — slow, chatty, occasionally invisible until the bill arrives. N+1 is the waiter phenomenon at scale.',
              },
              {
                type: 'p',
                text: '**Eager** loads with `Include(x => x.X).ThenInclude(...)` in one query (or split queries to avoid Cartesian explosion). **Lazy** loads on first navigation access — requires lazy-loading proxies (`UseLazyLoadingProxies`, virtual navigations), a feature most teams now avoid in web apps. **Explicit** uses `ctx.Entry(o).Reference(...).LoadAsync()`. The **N+1** problem is N lazy loads of children triggered per row — usually in a loop, materialised entities, or foreach over an enumerable. **Projections** (`Select` into DTOs) sidestep the whole question.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'How each strategy translates to SQL',
                steps: [
                  { title: 'Single include → JOIN', detail: 'Include generates LEFT JOIN for references and (for collections) a JOIN returning duplicated parent rows, deduped by EF during materialisation.' },
                  { title: 'Multiple collection includes → Cartesian explosion', detail: 'Two collection includes multiply rows; materialisation grows superlinearly. `AsSplitQuery()` rewrites each include as its own query to avoid duplicate data, trading extra round-trips.' },
                  { title: 'Lazy access → separate query on demand', detail: 'A navigation property access triggers a synchronous DB query (async-only in EF Core is not honoured for property access, which can block). A loop over N parents means N extra queries — the N+1.' },
                  { title: 'Projection → single SQL, only needed columns', detail: '`Select(dto => new X(o.Id, c.Name))` compiles to a lean join; no full entity materialisation, no tracking (projection with AsNoTracking not even needed — projections are not tracked unless entity types appear).' },
                  { title: 'Split query', detail: 'AsSplitQuery splits into one query per include; safer for wide graphs; slightly more round-trips; consistent data only within each query (no cross-query transaction).' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Where the N+1 actually happens',
                props: {
                  steps: [
                    { node: 'query parents', packet: 'list of 100', narration: 'One query returns N parents', detail: 'Tracked parents carry null navigations until they are loaded.' },
                    { node: 'foreach accesses o.Customer', packet: 'query #2', narration: 'Lazy proxies fire a SELECT per navigation access', detail: 'Only visible when lazy-loading is enabled and navigations are virtual; silently slow.' },
                    { node: '…repeat × N', packet: 'N queries', narration: 'N+1 round-trips — this is the classic N+1', detail: 'Works at dev scale, collapses at prod scale with connection pool saturation.' },
                    { node: 'fix with Include / projection', packet: '1 query', narration: 'Eager load or project to DTO in a single SQL', detail: 'Same result, one round-trip, and you can see it in ToQueryString() during review.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Eager
var orders = await db.Orders
    .Include(o => o.Customer)
    .Include(o => o.Items).ThenInclude(i => i.Product)
    .AsSplitQuery()                       // avoid Cartesian explosion with 2 collections
    .ToListAsync(ct);

// Lazy: virtual navigations + proxy package — usually a trap in web apps
public class Order { public virtual Customer Customer { get; set; } }  // proxy loads on access

// Explicit
await db.Entry(order).Reference(o => o.Customer).LoadAsync(ct);
await db.Entry(order).Collection(o => o.Items).LoadAsync(ct);

// Projection — usually the best answer
var rows = await db.Orders
    .Where(o => o.CustomerId == cid)
    .Select(o => new OrderRow(o.Id, o.Total, o.Customer.Name, o.Items.Count))
    .ToListAsync(ct);`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Lazy loading is a trap in web APIs',
                text: 'It silently fires synchronous DB queries — including inside serialisation (System.Text.Json walking navigations), which is a hidden N+1. Modern .NET codebases either disable it or restrict it to desktop/test contexts. If you keep it, keep navigations `virtual` and make tests catch it via query-count assertions.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical API uses projections for list endpoints (only the columns the UI shows), Include+AsSplitQuery for detail endpoints that need a full graph, and explicit LoadAsync in command handlers that need to fetch one related aggregate after a mutation. Query-count assertions in tests (`Npgsql`/EF interceptors counting rounds) catch N+1s in review — a common test discipline for EF-heavy teams.',
              },
              {
                type: 'qa',
                question: 'When is a split query better than one query with includes?',
                answer: 'When a query has multiple collection includes or a wide graph making the single SQL huge/Cartesian: AsSplitQuery issues one query per include (plus the root) to avoid row duplication. Trade-off is extra round-trips and non-atomic cross-query consistency — acceptable for most read paths, not for exact cross-graph snapshots.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Eager loading = Include/ThenInclude in the initial query.',
                'Lazy loading = proxy-triggered navigation load on access.',
                'Explicit loading = Entry(...).LoadAsync on demand.',
                'N+1 = one root query plus one per lazily loaded child.',
                'Split query = EF Core rewriting a wide include graph into multiple SQLs.',
                'Projection = Select into a DTO shape, no full entity materialisation.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Include/ThenInclude = eager, in one SQL; split query avoids Cartesian explosion.',
          'Lazy loading is proxy-driven and hidden — usually wrong for web apps.',
          'Explicit LoadAsync is for on-demand graph filling in command handlers.',
          'Projections (Select DTOs) are usually the best answer — fewer columns, no tracking.',
          'N+1 shows up in loops and serialisation; catch it with query-count tests.',
        ],
        terminology: [
          { term: 'Include', def: 'Eager-load a navigation property in the same query' },
          { term: 'Lazy-loading proxies', def: 'Virtual navigations that fetch on first access' },
          { term: 'N+1', def: 'Root query plus one per lazily accessed child' },
          { term: 'AsSplitQuery', def: 'Rewrite a wide include graph as multiple queries' },
        ],
        mentalModel:
          'Eager = combo plate on one trip; explicit = à la carte on demand; lazy = waiter running to the kitchen for every side dish — the classic N+1.',
        thirtySecondAnswer:
          'EF Core offers eager loading (Include/ThenInclude, one SQL with joins — use AsSplitQuery to avoid Cartesian explosion with multiple collection includes), lazy loading (proxy-loaded virtual navigations — mostly a web-API antipattern because it hides queries and fires them even during serialisation), and explicit loading (Entry(...).LoadAsync for command handlers). The N+1 appears when a loop or serialiser touches navigations one at a time. The best fix is usually a projection: `Select` into a DTO that SQL computes lean, no tracking, no graph materialisation.',
        interview: [
          {
            kind: 'concept',
            question: 'Compare eager, lazy and explicit loading in EF Core.',
            answer: 'Eager (Include/ThenInclude) in the same query — best for known needs. Lazy (proxy-based virtual navigations) loads on access — convenient but hidden queries, and serialisation can trigger N+1. Explicit (Entry(...).LoadAsync) for on-demand graph filling. Choose by data needs; projection often beats all three.',
            explanation: 'Core loading question.',
            testing: 'Do they know SQL-level implications, not just syntax.',
            commonWrong: 'Defaulting to lazy loading for convenience.',
          },
          {
            kind: 'concept',
            question: 'What is N+1 and where does it usually hide?',
            answer: 'One query for parents plus N queries for children lazily loaded per row. It hides in foreach loops over entities, in serialisation walking virtual navigations, and in view-model assembly code. Fix with Include/projection; catch with query-count tests.',
            explanation: 'Top EF Core perf question.',
            testing: 'Whether they can spot N+1 in code samples.',
            commonWrong: 'Assuming a single Include chain prevents all N+1 (it can, but loops don\'t).',
          },
          {
            kind: 'concept',
            question: 'When do you use AsSplitQuery, and what does it cost?',
            answer: 'When the query has multiple collection includes producing a Cartesian product — one SQL is huge with duplicated data. Splitting emits one query per include, avoiding duplication. Cost: more round-trips, no atomic cross-query snapshot.',
            explanation: 'Modern EF Core feature.',
            testing: 'Whether they know why it exists.',
            commonWrong: 'Thinking split query is automatically faster; it trades row duplication for round-trips.',
          },
          {
            kind: 'scenario',
            question: 'A list endpoint takes 2s because each order row triggers an extra query. Diagnose & fix.',
            answer: 'Likely lazy-loading proxies or a loop calling a repository per item. Inspect generated SQL (ToQueryString / logging). Fix by projecting in one query (`Select` with joins/counts) or a single Include with AsSplitQuery; also add a query-count assertion in a test.',
            explanation: 'Real-world N+1 debugging.',
            testing: 'Do they reach for SQL inspection first.',
            commonWrong: 'Caching the endpoint to hide the N+1.',
          },
          {
            kind: 'scenario',
            question: 'You need orders with customers, items, and product names for a detail page, but the generated SQL looks enormous. What do you do?',
            answer: 'Use `.Select` to a DTO containing only needed columns; EF Core generates a lean join. If a full graph is unavoidable, use Include + AsSplitQuery. Verify with ToQueryString and measure materialisation CPU.',
            explanation: 'Detail-page data shaping.',
            testing: 'Whether they reach for projection naturally.',
            commonWrong: 'Keeping includes and raising timeouts.',
          },
          {
            kind: 'followup',
            question: 'How do you stop lazy-loading accidents in a large team?',
            answer: 'Do not register UseLazyLoadingProxies (then navigations without Includes simply throw or return null, surfacing the issue), keep navigations non-virtual unless needed, enforce query-count assertions in integration tests, and review with ToQueryString in PRs for read endpoints.',
            explanation: 'Team-level discipline.',
            testing: 'Whether they think about prevention, not just fixes.',
            commonWrong: 'Enabling lazy loading for "convenience" then retrofitting fixes.',
          },
        ],
        sources: [
          { label: 'Loading related data — EF Core', url: 'https://learn.microsoft.com/en-us/ef/core/querying/related-data' },
          { label: 'Single vs split queries', url: 'https://learn.microsoft.com/en-us/ef/core/querying/single-split-queries' },
        ],
      },
      {
        id: 'dotnet-efcore-transactions',
        title: 'Transactions, Migrations & Optimistic Concurrency',
        priority: 'must',
        minutes: 15,
        summary:
          'EF Core wraps every SaveChanges in a transaction; you can take over with BeginTransaction/ExecutionStrategy, control schema with migrations, and handle concurrent edits with a row version (concurrency token) instead of pessimistic locks.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A transaction is an "all or nothing" receipt: SaveChanges prints one automatically. Optimistic concurrency is a stamp on the form — if someone already filed a newer stamp, you re-read and re-apply, instead of sitting on the chair (lock) so nobody else can.',
              },
              {
                type: 'p',
                text: 'Every `SaveChanges` runs in a single transaction (or joins an ambient one). `Database.BeginTransaction` groups multiple SaveChanges; `ExecutionStrategy` patterns wrap retries (EnableRetryOnFailure) around multi-statement work. **Migrations** (`dotnet ef migrations add X`, `Database.Migrate()`) keep schema in source control; a migrations history table tracks applied versions. **Optimistic concurrency** uses a row-version token (rowversion, xmin, or a version int) — EF Core throws `DbUpdateConcurrencyException` when the version changed between read and write; the winner-retry pattern resolves it.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'A multi-step consistent write',
                steps: [
                  { title: 'Open transaction', detail: '`await using var tx = await db.Database.BeginTransactionAsync(ct);` — subsequent SaveChanges join it.' },
                  { title: 'Work inside', detail: 'Multiple SaveChanges/ExecuteUpdate calls participate; failure rolls back everything you did inside.' },
                  { title: 'Retry strategy interplay', detail: 'With EnableRetryOnFailure (resiliency), explicit multi-SaveChanges transactions must be wrapped in the ExecutionStrategy (`db.Database.CreateExecutionStrategy().ExecuteAsync(...)`) or the retry can re-run only part of your work.' },
                  { title: 'Commit', detail: '`await tx.CommitAsync(ct);` releases locks, then SaveChanges returns; ambient `System.Transactions.TransactionScope` is another route but has provider caveats.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Multi-step transaction with retry-safe wrapping
var strategy = db.Database.CreateExecutionStrategy();
await strategy.ExecuteAsync(async () =>
{
    await using var tx = await db.Database.BeginTransactionAsync(ct);
    db.Add(order); await db.SaveChangesAsync(ct);
    await db.Database.ExecuteSqlAsync($"UPDATE inventory SET qty = qty - {qty} WHERE sku = {sku}", ct);
    await tx.CommitAsync(ct);
});

// Optimistic concurrency
public class Order { public uint Version { get; set; } }  // [Timestamp]/xmin auto-detected
modelBuilder.Entity<Order>().Property(o => o.Version).IsRowVersion();

try { await db.SaveChangesAsync(ct); }
catch (DbUpdateConcurrencyException ex)
{
    var entry = ex.Entries.Single();
    var dbValues = entry.GetDatabaseValues()!;   // who actually changed it
    var proposed = entry.ToObject();
    // resolve: reload & re-apply, or use dbValues as the authoritative winner
}`,
              },
              {
                type: 'callout',
                tone: 'why',
                title: 'Why optimistic, not pessimistic, by default',
                text: 'Locks block readers and writers and die with connection hiccups; web apps have high contention volatility and are better with a conflict-detected retry. Pessimistic (`SELECT FOR UPDATE` / hints) is justified for short critical sections with genuinely high contention (e.g. inventory decrement) — often that is where you reach for `SELECT FOR UPDATE` or a SQL-side atomic update instead.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Optimistic concurrency on update',
                props: {
                  steps: [
                    { node: 'read order', packet: 'version v1', narration: 'Entity loaded with row version v1', detail: 'EF Core records the version as a concurrency token when you mark it IsRowVersion/ConcurrencyToken.' },
                    { node: 'edit & save', packet: 'UPDATE ... WHERE Version = v1', narration: 'SaveChanges includes the version in the WHERE clause', detail: 'The version check is inside the UPDATE itself — atomic on the DB side.' },
                    { node: '0 rows affected', packet: 'conflict', narration: 'Someone else updated first → DbUpdateConcurrencyException', detail: 'EF Core detects the rowcount mismatch and surfaces it as a typed exception rather than silently overwriting.' },
                    { node: 'resolve', packet: 'reload & retry', narration: 'Re-read current values, re-apply your change, save again', detail: 'Or declare the DB the winner — client-specific policy.' },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A common command handler: `db.Add/update; await db.SaveChangesAsync(ct);` — EF Core\'s implicit transaction suffices. When a flow must update two aggregates plus a queue outbox row, it opens an explicit transaction. Migrations: `dotnet ef migrations add x` committed to source; `Database.Migrate()` runs at startup only in non-prod or a controlled migration job (prod usually runs migrations in a pre-deploy step to prevent concurrent migrations). An app where several admins edit customer profiles uses a `uint` Version token and shows a "someone else changed this" resolution UI on conflict.',
              },
              {
                type: 'qa',
                question: 'Is `ExecuteUpdate`/`ExecuteDelete` (EF Core 7+) also transactional?',
                answer: 'Yes — each command runs in its own implicit transaction; combine multiple ExecuteUpdate/ExecuteDelete or SaveChanges calls under an explicit transaction when you need all-or-nothing across steps.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Implicit transaction = SaveChanges\'\'s own single transaction.',
                'ExecutionStrategy = retry-aware wrapper (EnableRetryOnFailure) for transient failures.',
                'Migrations = source-controlled schema evolution with a history table.',
                'Concurrency token = column checked in UPDATE/DELETE WHERE clause (e.g. rowversion/xmin).',
                'DbUpdateConcurrencyException = typed conflict surfacing from optimistic concurrency.',
                'Outbox pattern = transactional event publishing to avoid dual-write inconsistencies.',
              ] },
            ],
          },
        ],
        takeaways: [
          'SaveChanges is already transactional; use explicit transactions across multiple saves/steps.',
          'With EnableRetryOnFailure, wrap multi-step transactions in the ExecutionStrategy.',
          'Migrations keep schema in source control; control who runs them (usually a step, not app start in prod).',
          'Optimistic concurrency = row-version tokens throwing DbUpdateConcurrencyException.',
          'Retry conflicts and resolve; pessimistic locking only when short critical sections justify it.',
        ],
        terminology: [
          { term: 'BeginTransaction', def: 'Group multiple SaveChanges into one transaction' },
          { term: 'ExecutionStrategy', def: 'Retry wrapper for transient DB failures' },
          { term: 'IsRowVersion', def: 'Marks a concurrency token auto-updated per row change' },
          { term: 'DbUpdateConcurrencyException', def: 'Thrown when a concurrency token check fails' },
        ],
        mentalModel:
          'Transaction = all-or-nothing receipt; migrations = the database’s version history; optimistic concurrency = a form stamp checked at filing time.',
        thirtySecondAnswer:
          'EF Core wraps every SaveChanges in a single transaction automatically; for multiple steps you open an explicit transaction via BeginTransaction, and with EnableRetryOnFailure you must wrap multi-save flows in the ExecutionStrategy so retries don\'\'t replay half your work. Migrations keep schema changes in source control with a history table, and in production you usually run them as a deployment step, not on app start. Optimistic concurrency uses a row-version token (rowversion/xmin or a version int) checked inside the UPDATE WHERE — a conflict throws DbUpdateConcurrencyException, which you handle by reloading and reapplying rather than holding a lock.',
        interview: [
          {
            kind: 'concept',
            question: 'How does EF Core handle transactions automatically, and when do you need explicit ones?',
            answer: 'Implicit: SaveChanges commits all tracked changes in one transaction. Explicit: BeginTransaction/TransactionScope when multiple SaveChanges/ExecuteSql calls must be one unit. With EnableRetryOnFailure you must wrap explicit transactions in the ExecutionStrategy.',
            explanation: 'Data consistency fundamentals.',
            testing: 'Whether they know the retry interaction — a classic trap.',
            commonWrong: 'Enabling retry and then wrapping multi-step work without the strategy.',
          },
          {
            kind: 'concept',
            question: 'Explain optimistic concurrency in EF Core and when to choose it over locks.',
            answer: 'A row-version column is included in the UPDATE/DELETE WHERE clause; a changed version means another writer intervened and EF throws DbUpdateConcurrencyException, which you resolve by re-reading, re-applying your change (last-write-wins logic or a UI prompt), and retrying. Pessimistic locking (SELECT FOR UPDATE or hints) is justified for short, high-contention critical sections or SQL-side atomic updates.',
            explanation: 'Concurrency design question.',
            testing: 'Do they know the mechanism and the exception type?',
            commonWrong: 'Assuming EF Core does optimistic concurrency automatically without a token.',
          },
          {
            kind: 'concept',
            question: 'How do EF Core migrations work and how do you run them safely in production?',
            answer: 'Migrations add source-controlled schema files (add/remove/update); `dotnet ef database update` or `Database.Migrate()` applies pending ones in the migrations history table order. Production usually runs migrations as a CI/CD step (with a lock/idempotency semantics) rather than at app start to avoid concurrent migrations and to keep deploys atomic.',
            explanation: 'Practical migrations workflow.',
            testing: 'Real-world migration discipline.',
            commonWrong: 'Running Database.Migrate() at every app start in a multi-instance deployment.',
          },
          {
            kind: 'scenario',
            question: 'You must decrement stock and insert an order atomically, with retries for transient DB failures. Design it.',
            answer: 'Wrap the whole flow in `CreateExecutionStrategy().ExecuteAsync` with an explicit transaction: decrement via SQL-side atomic update (or a locked read if logic requires), insert the order, commit; on retry the strategy replays the whole unit. Alternatively use a SQL-side stored proc for one round-trip. Add an outbox row in the same transaction to notify downstream via a worker.',
            explanation: 'Applied transaction + retry discipline.',
            testing: 'Whether they can compose these features safely.',
            commonWrong: 'Calling SaveChanges in a loop inside a transaction without the strategy — retries replay only partial work.',
          },
          {
            kind: 'scenario',
            question: 'Two admins edit the same customer profile; the second save silently overwrites the first. What do you implement?',
            answer: 'Add a concurrency token (uint Version with IsRowVersion or [Timestamp] for SQL Server / xmin for Postgres), catch DbUpdateConcurrencyException, and present both versions for resolution (or auto-merge policy). Optionally use a UI ETag with If-Match to surface conflicts at the HTTP layer.',
            explanation: 'Real-world concurrency UX.',
            testing: 'Whether they know to use EF Core tokens rather than manual checks.',
            commonWrong: 'Adding a manual "last updated at" comparison without a token — EF Core does not enforce it.',
          },
          {
            kind: 'followup',
            question: 'How would you publish a domain event after a successful SaveChanges without risking a lost event?',
            answer: 'Transactional outbox: write the event as a row in the same transaction as the entity change (using an interceptor or explicit insert), then a background worker with a retry loop reads and publishes to a broker, marking sent. Avoid publishing inside SaveChanges (uncommitted state) or in a separate call (lost on rollback).',
            explanation: 'Follow-up on consistent side effects.',
            testing: 'Whether they reach for the outbox pattern.',
            commonWrong: 'Firing events in a background thread after SaveChanges without a durable queue.',
          },
        ],
        sources: [
          { label: 'Using transactions — EF Core', url: 'https://learn.microsoft.com/en-us/ef/core/saving/transactions' },
          { label: 'Migrations overview', url: 'https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/' },
          { label: 'Handling concurrency conflicts', url: 'https://learn.microsoft.com/en-us/ef/core/saving/concurrency' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m8',
    title: 'Security',
    blurb: 'JWT auth flow end-to-end, OAuth2/OIDC with Entra ID, claims-based authorisation, CORS, HTTPS and secrets management.',
    lessons: [
      {
        id: 'dotnet-jwt',
        title: 'JWT Authentication & Claims-Based Authorisation',
        priority: 'must',
        minutes: 16,
        summary:
          'A JWT is a signed, self-contained bundle of claims the server verifies with a key — no session lookup. Authorisation in ASP.NET Core is claims → policies → requirements; get the three apart and most security questions answer themselves.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A JWT is a laminated wristband: the bouncer (your API) can read everything printed on it — name, roles, expiry — and trust it because the club (issuer) signed the lamination. No need to call the club on every entry. Claims are the printed fields; policies are the house rules ("must have VIP + under 21" etc.).',
              },
              {
                type: 'p',
                text: 'A **JWT** = header + payload (claims) + signature, `base64url`-encoded. The API validates signature (`JwtBearerHandler` with `JwtBearerOptions` — issuer, audience, signing keys from JWKS or KeyVault) and standard claims (`exp`, `iat`, `nbf`, `iss`, `aud`, `sub`). **Claims** are `Claim` objects on `ClaimsPrincipal`; **policies** in ASP.NET Core are named requirements (`AddAuthorization` + `RequireClaim`, `RequireRole`, or a custom `IAuthorizationRequirement`+`AuthorizationHandler`). Roles are just a claims convention.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'The JWT flow, end to end',
                steps: [
                  { title: 'Client authenticates', detail: 'With an identity provider (OIDC code flow) or your own auth endpoint (rare, avoid). Gets an access token (JWT) — stored memory/bff or (sparingly) cookie.' },
                  { title: 'Client sends Bearer header', detail: '`Authorization: Bearer <token>`; middleware (JwtBearerHandler) intercepts before the endpoint.' },
                  { title: 'Validate', detail: 'JwtBearerHandler checks signature (from signing keys/JWKS cached in TokenValidationParameters), issuer, audience, lifetime/exp, algorithm restrictions; rejects with 401 on failure.' },
                  { title: 'Build principal', detail: 'Claims map into a ClaimsPrincipal (claims transformation can adjust them); this is what your code sees as User.' },
                  { title: 'Authorise', detail: 'UseAuthorization evaluates endpoint metadata requirements — roles/claims/policies; fails return 403, not 401.' },
                  { title: 'Refresh', detail: 'Access tokens are short-lived (5–60 min); refresh tokens (OIDC) or silent renewal via the IdP replaces them. Revocation means short TTL plus a deny-list, not token deletion.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'JWT validation inside the API',
                props: {
                  steps: [
                    { node: 'client', packet: 'Bearer token', narration: 'Token arrives on every request', detail: 'Self-contained claims; no session lookup on the server.' },
                    { node: 'JwtBearerHandler', packet: 'validate', narration: 'Signature, issuer, audience, lifetime', detail: 'Failure → 401 without calling your code; keys come from JWKS or your own signing config.' },
                    { node: 'ClaimsPrincipal', packet: 'User', narration: 'Claims transformed into the principal', detail: 'sub, roles, scopes, tenant become Claim objects; claims transformation can add derived ones.' },
                    { node: 'UseAuthorization', packet: 'policy check', narration: 'Endpoint policies evaluate against claims', detail: 'Failure → 403; a missing token gave 401 earlier — different failure layers.' },
                    { node: 'endpoint runs', narration: 'User injected / User property available', detail: 'Business code reads User.FindFirst("sub") etc; never trust a header claim the handler did not build.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Modern Entra ID / any OIDC issuer
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.Authority = "https://login.microsoftonline.com/{tenantId}/v2.0";
        o.Audience = "api://orders-api";
        o.TokenValidationParameters = new()
        {
            ValidIssuers = ["https://login.microsoftonline.com/{tenantId}/v2.0"],
            ClockSkew = TimeSpan.FromSeconds(30),
        };
    });
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("CanRefund", p => p.RequireRole("Refunder", "Admin"))
    .AddPolicy("OwnOrder", p => p.AddRequirements(new OwnOrderRequirement()));

public sealed class OwnOrderRequirement : IAuthorizationRequirement;
public sealed class OwnOrderHandler(IDbContextFactory<AppDbContext> dbf) : AuthorizationHandler<OwnOrderRequirement, Guid>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext ctx, OwnOrderRequirement req, Guid orderId)
    {
        var userId = ctx.User.FindFirstValue("sub");
        await using var db = await dbf.CreateDbContextAsync();
        if (await db.Orders.AnyAsync(o => o.Id == orderId && o.Customer.Subject == userId)) ctx.Succeed(req);
    }
}`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'Common JWT mistakes',
                text: 'Trusting claims the client sent rather than what the handler validated; long-lived access tokens (no refresh flow); storing tokens in localStorage for an SPA (XSS-readable) instead of a BFF/cookie; signing keys committed to source; putting PII in the payload (visible to anyone with the token). Clock skew: always set an explicit small value rather than accepting the 5-minute default.',
              },
              {
                type: 'qa',
                question: 'What is the difference between Authentication and Authorization in ASP.NET Core?',
                answer: 'Authentication establishes who you are (401 on failure) — identity schemes (JWT Bearer, OIDC, cookies). Authorization decides what you may do (403 on failure) — policies and endpoint metadata. UseAuthentication runs before UseAuthorization in the pipeline.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical modern service: your SPA calls the BFF (or the API directly for internal apps) which authenticates via OIDC with Entra ID; the BFF uses cookie+Antiforgery to the API and passes a short-lived bearer down. The API validates with JwtBearer, has policies like "CanRefund" (role claim) plus resource-aware handlers ("OwnOrder"). Access tokens are 5-10 min; refresh handled by the BFF; no tokens in localStorage.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'JWT = signed base64url header.payload.signature; self-contained claims.',
                'Claim = a typed key/value about the user in ClaimsPrincipal.',
                'Policy = named set of requirements evaluated by UseAuthorization.',
                'IAuthorizationRequirement/Handler = custom resource-based authorisation logic.',
                'JWKS = the issuer’s published signing keys.',
                'BFF = backend-for-frontend pattern holding tokens server-side.',
              ] },
            ],
          },
        ],
        takeaways: [
          'JWT is signed, self-contained claims — no session lookup, validated on signature/issuer/audience/lifetime.',
          '401 = who you are fails (authentication); 403 = what you may do fails (authorisation).',
          'Roles are a claims convention; policies + requirements are the real framework model.',
          'Resource-based authorisation uses IAuthorizationHandler for per-object checks.',
          'Never trust a claim the handler did not validate; keep tokens short-lived and out of localStorage.',
        ],
        terminology: [
          { term: 'JWT', def: 'JSON Web Token: header + payload + signature' },
          { term: 'Claim', def: 'Identity attribute carried in the token/principal' },
          { term: 'Policy', def: 'Named authorisation requirements evaluated per endpoint' },
          { term: 'JWKS', def: 'JSON Web Key Set — issuer’s public signing keys' },
          { term: 'Resource-based authorisation', def: 'Policy checks tied to the object being acted on' },
        ],
        mentalModel:
          'JWT = laminated wristband trusted by its signature; claims = the printed fields; policies = the house rules that the bouncer reads from the wristband.',
        thirtySecondAnswer:
          'A JWT is header + payload + signature, base64url-encoded; the API validates signature (via JWKS or configured keys), issuer, audience and lifetime, then turns validated claims into a ClaimsPrincipal. Authentication (JwtBearerHandler) answers "who are you" and fails with 401; authorisation (UseAuthorization) evaluates endpoint policies — RequireRole/RequireClaim or custom IAuthorizationRequirement handlers for resource-based checks — and fails with 403. Practical hygiene: short access tokens with a refresh flow, tokens out of localStorage (use a BFF), explicit clock skew, and never trusting claims that were not validated.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through what happens when a request arrives with a Bearer token.',
            answer: 'JwtBearerHandler validates signature against issuer keys, checks iss/aud/exp/clock skew, builds a ClaimsPrincipal from the claims (with claims transformation if registered), then UseAuthorization evaluates endpoint policies/requirements — 401 on auth failure, 403 on policy failure.',
            explanation: 'The canonical JWT question.',
            testing: 'Do they know validation is the handler and authorisation is separate?',
            commonWrong: 'Confusing authentication and authorisation failure codes.',
          },
          {
            kind: 'concept',
            question: 'How do you do resource-based authorisation — that is, "can this user edit THIS order"?',
            answer: 'A custom IAuthorizationRequirement + AuthorizationHandler<TRequirement, TResource> that loads/checks the resource (via a DbContext factory or service) and calls Succeed; register the policy with requirements and call `IAuthorizationService.AuthorizeAsync(user, orderId, "OwnOrder")` in the handler.',
            explanation: 'The practical, non-trivial extension.',
            testing: 'Whether they go past role-based answers.',
            commonWrong: 'Suggesting a role check — it does not know the resource identity.',
          },
          {
            kind: 'concept',
            question: 'What claims matter for a JWT and what do you never put in it?',
            answer: 'Standard iss, sub, aud, exp/iat/nbf, plus your app claims (roles, tenant, scopes). Never put PII, secrets, or mutable state (e.g. "is premium today") — the payload is readable by anyone who has the token, and changes require a re-issued token since there is no revocation.',
            explanation: 'JWT payload discipline.',
            testing: 'Do they treat tokens as public data?',
            commonWrong: 'Storing addresses/emails as though encoded = protected.',
          },
          {
            kind: 'scenario',
            question: 'An API receives a token with role "admin" in the payload but your policy check for "Admin" rejects it. What is going on?',
            answer: 'Likely the claim does not map — JWT handlers expect "role" to map to ClaimTypes.Role and are case/prefix sensitive; Entra ID roles come as the "roles" claim in v2.0, and token version or ClaimTypeMapping can differ. Map via RoleClaimType in TokenValidationParameters or use policies that target the literal claim ("roles" contains value).',
            explanation: 'Realistic Entra ID mapping bug.',
            testing: 'Do they debug claim mapping?',
            commonWrong: 'Assuming claim names match convention across IdPs.',
          },
          {
            kind: 'scenario',
            question: 'You are designing an SPA + API and need to store tokens. What do you choose and why?',
            answer: 'A BFF: tokens live server-side (cookie with HttpOnly/Secure/SameSite=Strict + CSRF protection) and the SPA gets only a session cookie; if there is no BFF, use in-memory tokens on the SPA with a refresh token rotation kept HttpOnly. Never localStorage — XSS can exfiltrate.',
            explanation: 'Modern front-end token storage.',
            testing: 'Do they know current best practice?',
            commonWrong: 'Recommending localStorage with a "it is base64-encoded" justification.',
          },
          {
            kind: 'followup',
            question: 'How would you revoke a stolen JWT immediately?',
            answer: 'You cannot retroactively invalidate a self-signed JWT without a denial list; you shorten the TTL (minutes), keep a server-side revocation list checked in middleware (rare cases), or switch to reference tokens/introspection (IdP checks each token). In practice the mix is: short TTL + refresh flow + deny-list for active incidents.',
            explanation: 'Hard-mode reality check.',
            testing: 'Do they know JWT\'s revocation weakness?',
            commonWrong: 'Claiming you can "delete the token".',
          },
        ],
        sources: [
          { label: 'JWT bearer authentication', url: 'https://learn.microsoft.com/en-us/aspnet/core/security/authentication/jwt-authn' },
          { label: 'Policy-based authorisation', url: 'https://learn.microsoft.com/en-us/aspnet/core/security/authorization/policies' },
          { label: 'Claims-based authorisation', url: 'https://learn.microsoft.com/en-us/aspnet/core/security/authorization/claims' },
        ],
      },
      {
        id: 'dotnet-oauth-oidc',
        title: 'OAuth2, OIDC & Microsoft Entra ID',
        priority: 'good',
        minutes: 12,
        summary:
          'OAuth2 is a delegation protocol (authorisation codes, scopes); OIDC is an identity layer on top (ID tokens, userinfo); Entra ID is Microsoft’s hosted IdP implementing both. The code flow with PKCE is the 2025 default for web and mobile apps.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'OAuth2 is a valet key: a valet (app) can drive your car within limits (scopes) without having your car key (password). OIDC adds to that key a laminated ID card (ID token) telling the system who you are. Entra ID is the parking-garage company that issues both.',
              },
              {
                type: 'p',
                text: '**OAuth 2.0** grants authorisation (delegated access) — flows: authorisation code + PKCE (recommended for web/mobile/SPA), client credentials (service-to-service), device code (TV/IoT). **OpenID Connect (OIDC)** layer on top: an `id_token` (JWT with identity claims), discovery document (`/.well-known/openid-configuration`), `userinfo` endpoint, `id_token` validation. **Microsoft Entra ID** (formerly Azure AD) is Microsoft’s tenant-based IdP; Entra External ID (formerly Azure AD B2C) is the customer-identity flavour.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Authorization code + PKCE, end to end',
                steps: [
                  { title: 'Redirect to authorize', detail: 'The app redirects the user to the IdP `/authorize` with client_id, redirect_uri, scope, `code_challenge` (SHA256 of verifier), state, nonce.' },
                  { title: 'User authenticates at IdP', detail: 'Entra ID may present MFA/B2C flows; the IdP validates the user, possibly requests consent for scopes.' },
                  { title: 'Authorization code back to redirect_uri', detail: 'The code is short-lived and single-use; `state` catches CSRF, `nonce` ties the eventual id_token to this round.' },
                  { title: 'Token exchange at /token', detail: 'The backend (confidential client) sends the code + client credentials + `code_verifier`; receives access_token, id_token, refresh_token, expires_in.' },
                  { title: 'Validate id_token', detail: 'Check signature (from JWKS), iss, aud (client_id), exp/iat, nonce; extract sub and claims; optionally call userinfo.' },
                  { title: 'Access token used', detail: 'Bearer tokens to APIs with scopes; refresh via refresh_token (rotation recommended). PKCE means even a stolen code is useless without the verifier.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Authorization code flow with PKCE',
                props: {
                  steps: [
                    { node: 'app', packet: 'redirect', narration: 'Sends user to /authorize with code_challenge', detail: 'PKCE: challenge = SHA256(verifier); state + nonce protect integrity and binding.' },
                    { node: 'IdP (Entra)', packet: 'authenticate', narration: 'User signs in, IdP issues a single-use code', detail: 'MFA/conditional access policies apply here at the IdP, not in your app.' },
                    { node: 'app backend', packet: 'POST /token', narration: 'Code + verifier + client creds exchanged for tokens', detail: 'Access token + id_token + refresh token; code is single-use and short-lived.' },
                    { node: 'app validates', packet: 'id_token', narration: 'Checks signature/iss/aud/exp/nonce', detail: 'After this, your app builds a local session (cookie or bearer issuance).' },
                    { node: 'API call', packet: 'Bearer access_token', narration: 'Access token authorises API calls with scopes', detail: 'Scopes are authorisation, not identity — the id_token was the identity step.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// OIDC in ASP.NET Core (confidential web app)
builder.Services.AddAuthentication(OpenIdConnectDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApp(builder.Configuration.GetSection("AzureAd"))
    // or generic OIDC for other IdPs:
    .AddOpenIdConnect(o =>
    {
        o.Authority = "https://login.microsoftonline.com/{tenant}/v2.0";
        o.ClientId = "..."; o.ClientSecret = "...";
        o.ResponseType = OpenIdConnectResponseType.Code;       // code flow
        o.UsePkce = true;
        o.SaveTokens = true;
    });

// Service-to-service: client credentials, get a token from Entra ID
var cred = new DefaultAzureCredential();
var token = await cred.GetTokenAsync(new TokenRequestContext(["api://orders-api/.default"]), ct);`,
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'OAuth2 vs OIDC — the interview distinction',
                text: 'OAuth2 delegates authorisation (can this app do X for me?). OIDC adds authentication (who is this user?): id_token, discovery, userinfo. An app asking a user to sign in needs OIDC; a service fetching data from another service on behalf of a user (delegated) needs OAuth2; a service calling another service (no user) uses OAuth2 client credentials. Entra ID is a tenant-scoped hosted IdP; Entra External ID is its customer-flavoured product.',
              },
              {
                type: 'qa',
                question: 'What is PKCE and why does it exist?',
                answer: 'Proof Key for Code Exchange: the client sends a hashed challenge at /authorize and must prove its unhashed verifier at /token. It defeats authorisation-code interception (public clients on mobile/SPA where the redirect can be observed) and is now recommended for all clients, not just public ones.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical SaaS: the SPA authenticates with Entra External ID (OIDC code + PKCE) to the BFF; the BFF holds the refresh token, validates the id_token, issues a protected cookie, and calls downstream APIs with access tokens. For service-to-service calls the backend uses client credentials (Managed Identity in Azure, so no client secret at all) with the `DefaultAzureCredential`. On-behalf-of flows (OAuth2 `act_as`) pass the user context from API to API inside one tenant.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Authorisation code + PKCE = the modern OAuth2 flow for web/mobile.',
                'Client credentials = service-to-service grant, no user.',
                'id_token = OIDC identity JWT with sub, iss, aud, nonce.',
                'Scopes = delegated permissions the resource server checks.',
                'Entra ID = Microsoft tenant-scoped IdP (formerly Azure AD).',
                'Entra External ID = customer identity product (formerly Azure AD B2C).',
              ] },
            ],
          },
        ],
        takeaways: [
          'OAuth2 delegates authorisation; OIDC adds authentication via id_token.',
          'Authorization code + PKCE is the default for web/mobile/SPA in 2025.',
          'Client credentials is the service-to-service grant — no user context.',
          'Entra ID is the tenant-scoped IdP; Entra External ID handles public customers.',
          'State + nonce protect the flow; validate id_token signature, iss, aud, exp, and nonce.',
        ],
        terminology: [
          { term: 'PKCE', def: 'Proof key for code exchange — protects against code interception' },
          { term: 'OIDC', def: 'OpenID Connect: identity on top of OAuth2' },
          { term: 'id_token', def: 'OIDC identity JWT (not for API calls as bearer)' },
          { term: 'On-behalf-of', def: 'Entra flow for API-to-API calls carrying a user context' },
        ],
        mentalModel:
          'OAuth2 = valet key (delegated access within scopes); OIDC = laminated ID card (verified identity); Entra ID = the company that issues both.',
        thirtySecondAnswer:
          'OAuth2 grants delegated authorisation — the recommended flow is authorisation code with PKCE, with state/nonce protecting the round-trip. OIDC sits on top: an id_token (validated for iss, aud, exp, nonce against discovery/JWKS) carries the identity, plus a userinfo endpoint and a session in your app. Service-to-service calls use OAuth2 client credentials (Managed Identity in Azure means no client secret at all), and on-behalf-of passes the user context from API to API. Microsoft Entra ID is the tenant-scoped hosted IdP, and Entra External ID is the customer-facing flavour.',
        interview: [
          {
            kind: 'concept',
            question: 'What is the difference between OAuth2 and OpenID Connect?',
            answer: 'OAuth2 is an authorisation framework (delegated access via tokens and scopes). OIDC is an identity layer on top: id_token, discovery, userinfo, session semantics. An app doing "sign in with X" uses OIDC; an app fetching data on behalf of a user from another service uses OAuth2.',
            explanation: 'Canonical distinction.',
            testing: 'Whether they know the two solve different problems.',
            commonWrong: 'Treating OAuth2 as authentication ("login with OAuth").',
          },
          {
            kind: 'concept',
            question: 'Why is the implicit flow deprecated and what replaced it?',
            answer: 'Implicit returned tokens in the URL fragment — XSS-readable and no refresh-token semantics. The modern flow is authorisation code + PKCE, returning tokens at the /token endpoint from a back-channel hop that is not exposed in browser history.',
            explanation: 'Modern OAuth2 hygiene.',
            testing: 'Whether they know the 2025 default.',
            commonWrong: 'Recommending implicit flow for SPAs.',
          },
          {
            kind: 'concept',
            question: 'How does PKCE work and what does it protect against?',
            answer: 'Client sends code_challenge = SHA256(verifier) at /authorize and the raw verifier at /token; the IdP hashes and compares. Protects against a stolen authorisation code (which alone is useless) — an interception attack on public clients.',
            explanation: 'Flow security mechanism.',
            testing: 'Do they know PKCE is cheap and universal?',
            commonWrong: 'Thinking PKCE is only for mobile apps.',
          },
          {
            kind: 'scenario',
            question: 'Two of your .NET services need to call each other with no user involved. What do you use and how does it work in Azure?',
            answer: 'OAuth2 client credentials. In Azure the standard is Managed Identity + DefaultAzureCredential requesting a token for the target’s scope (api://target/.default), validated by the target as Entra ID bearer. No client secrets in configuration, and Managed Identities rotate automatically.',
            explanation: 'Pragmatic Azure-side integration.',
            testing: 'Do they know Managed Identity as the clean path?',
            commonWrong: 'Handing out long-lived client secrets in appsettings.',
          },
          {
            kind: 'scenario',
            question: 'An API must call another API on behalf of the signed-in user. Which flow and how do you set it up?',
            answer: 'On-behalf-of (OBO): the first API takes the user’s bearer token, exchanges it at Entra ID with its client credentials for a new token scoped to the downstream API, then calls downstream. Configure with Microsoft.Identity.Web in ASP.NET Core; downstream validates as usual.',
            explanation: 'Realistic multi-tier scenario.',
            testing: 'Do they know OBO exists and how it differs from client credentials?',
            commonWrong: 'Forwarding the original token (scope/audience mismatch) or over-permissive scopes.',
          },
          {
            kind: 'followup',
            question: 'What does Entra ID do that a plain OIDC provider does not?',
            answer: 'Conditional access & MFA policies, groups and role assignment semantics, tenant-based app registrations with consent workflow, B2B guest access, admin consent flows, and integration with Microsoft 365 — plus Entra External ID for public customer flows. A generic OIDC IdP covers the protocol; Entra adds the enterprise layer.',
            explanation: 'IdP capability difference.',
            testing: 'Whether they know the enterprise extras, not just the protocol.',
            commonWrong: 'Assuming "Entra ID = OIDC" only.',
          },
        ],
        sources: [
          { label: 'Microsoft identity platform & OAuth 2.0', url: 'https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow' },
          { label: 'OpenID Connect documentation', url: 'https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols-oidc' },
          { label: 'Microsoft.Identity.Web', url: 'https://learn.microsoft.com/en-us/entra/msal/dotnet/microsoft-identity-web/' },
        ],
      },
      {
        id: 'dotnet-security-hygiene',
        title: 'CORS, HTTPS, Secrets & Rate Limiting',
        priority: 'good',
        minutes: 11,
        summary:
          'The daily security plumbing: CORS is not authentication (it is browser-enforced readability), HTTPS/HSTS is transport hygiene, secrets belong in Key Vault/Managed Identity, and ASP.NET Core 8 has built-in rate limiting with partitioned policies.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'CORS is not a locked door — it is the doorman deciding whether the browser will read the response back to the visitor. HTTPS is the armoured truck between buildings. Secrets in appsettings are keys taped to the wall; Key Vault/Managed Identity are the safe behind reception. Rate limiting is the bouncer counting guests; CSP/XSS/CSRF are the house rules printed at the bar.',
              },
              {
                type: 'p',
                text: '**CORS**: browser-enforced, server-declared policy (`Access-Control-Allow-Origin` etc.) — preflighted for non-simple requests. It does not block non-browser clients; it is about cross-origin resource *reading*. **HTTPS/HSTS**: enforce scheme with redirects + HSTS, Kestrel can terminate TLS natively or behind a reverse proxy. **Secrets**: user secrets in dev, Key Vault (or AWS Secrets Manager) in prod, Managed Identity for auth to it, never appsettings committed. **Rate limiting** (.NET 8 `AddRateLimiter`): fixed/concurrency/sliding/token bucket partitioned per user/IP/policy.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'A CORS preflight round trip',
                steps: [
                  { title: 'Browser sends OPTIONS', detail: '`Origin` header triggers an OPTIONS preflight for anything non-simple (custom headers, PUT/DELETE, non-null content types). The server must allow the origin/method/header combination explicitly.' },
                  { title: 'Middleware answers', detail: 'UseCors before auth (it short-circuits preflight); failure = no Access-Control-Allow-* headers, browser blocks the response — the request still hit your server.' },
                  { title: 'Actual call', detail: 'With AllowCredentials, origin must be exact (never `*`), and cookies flow only with credentials and proper SameSite semantics on the API side.' },
                  { title: 'Rate limiter', detail: 'AddRateLimiter with a policy (fixed window, sliding, token bucket, concurrency) and a partitioner (e.g. per user id or IP); rejected requests return 429 with a Retry-After; global or per-route via `RequireRateLimiting`.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'A browser request with CORS in place',
                props: {
                  steps: [
                    { node: 'browser', packet: 'OPTIONS preflight', narration: 'Browser pre-checks a non-simple request', detail: 'It asks: may I send DELETE with header X-Tenant-Id from origin A? Your server must explicitly allow.' },
                    { node: 'server CORS middleware', packet: '204 or reject', narration: 'Sets Access-Control-Allow-Origin/Methods/Headers', detail: 'If not allowed, the browser blocks the *response* — the request still reaches your server, so CORS is not a security wall by itself.' },
                    { node: 'actual request', packet: 'DELETE', narration: 'Now the real call goes out with credentials if allowed', detail: 'Cookies/SameSite and AllowCredentials must agree; `*` origin + credentials is rejected by the spec.' },
                    { node: 'server responds', packet: '200', narration: 'Response flows; the browser exposes it only if CORS headers agree', detail: 'Non-browser clients ignore CORS entirely — a reminder that it is not authorisation.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// CORS policy
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins("https://app.contoso.com").AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

// Rate limiting (.NET 8+) — partitioned token bucket per user
builder.Services.AddRateLimiter(o =>
{
    o.AddPolicy("api", ctx => RateLimitPartition.GetTokenBucketLimiter(
        ctx.User.Identity?.Name ?? ctx.Connection.RemoteIpAddress!.ToString(),
        _ => new TokenBucketRateLimiterOptions { TokenLimit = 100, TokensPerPeriod = 10, ReplenishmentPeriod = TimeSpan.FromSeconds(1) }));
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
});
app.UseRateLimiter();

// Secrets
builder.Configuration.AddAzureKeyVault(new Uri(kvUri), new DefaultAzureCredential());`,
              },
              {
                type: 'qa',
                question: 'Does CORS protect my API?',
                answer:
                  'Not against non-browser clients — curl ignores CORS. It is a browser-side resource-reading policy, not an authorisation mechanism. Real protection is authn/authz, input validation, CSRF tokens for cookie-based flows, and XSS controls.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical production app: CORS policy listing the exact SPA origin (no `*` with credentials); HSTS at the edge; Kestrel with TLS or a reverse proxy doing termination; secrets via Key Vault + Managed Identity (no connection strings in code); `AddRateLimiter` with a global sliding window plus a stricter "auth" partition per IP on login and password-reset endpoints to blunt credential stuffing; CSP headers set in middleware; cookie SameSite=Strict.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'CORS = browser-enforced cross-origin readability policy.',
                'Preflight = OPTIONS probe before a non-simple request.',
                'HSTS = Strict-Transport-Security header forcing HTTPS.',
                'Managed Identity = Entra-managed credential for Azure access without secrets.',
                'Token bucket / sliding window = rate limiter algorithms (partitioned per user/IP).',
                'CSRF = cross-site request forgery; mitigated by cookies SameSite + tokens.',
              ] },
            ],
          },
        ],
        takeaways: [
          'CORS is browser-side readability, not authorisation.',
          'HTTPS + HSTS is table stakes; Kestrel can terminate TLS or sit behind a proxy.',
          'Never commit secrets; use user secrets in dev and Key Vault/Managed Identity in prod.',
          '.NET 8 rate limiting supports partitioned policies (per user/IP) and 429s with Retry-After.',
          'CSRF protection pairs with cookie auth (SameSite + antiforgery tokens).',
        ],
        terminology: [
          { term: 'CORS', def: 'Cross-origin resource sharing policy (browser side)' },
          { term: 'Preflight', def: 'OPTIONS probe before non-simple cross-origin requests' },
          { term: 'HSTS', def: 'Strict-Transport-Security enforcement of HTTPS' },
          { term: 'Rate limiter partition', def: 'Per-user/IP policy key for limiting rules' },
        ],
        mentalModel:
          'CORS = doorman deciding what browsers may read; HTTPS = armoured truck; Key Vault = the safe; rate limiter = bouncer with a clicker per guest.',
        thirtySecondAnswer:
          'CORS is a browser-enforced policy about reading cross-origin responses — the server declares allowed origins/methods/headers via preflight OPTIONS — but it does not authorise non-browser clients, so it is not security. HTTPS/HSTS enforce transport. Secrets live in Key Vault (or Secrets Manager) reached with Managed Identity, never in committed config. Rate limiting arrives natively in .NET 8: AddRateLimiter with fixed/sliding/token-bucket/concurrency algorithms partitioned per user or IP, returning 429 with Retry-After — typically a global policy plus tighter partitions for auth-sensitive routes.',
        interview: [
          {
            kind: 'concept',
            question: 'What exactly does CORS do, and what does it NOT do?',
            answer: 'It is a browser-side mechanism: the server declares which origins/methods/headers it allows, with an OPTIONS preflight for non-simple requests; the browser enforces readability of the response. It does nothing for non-browser clients, does not stop the request from hitting your server, and is not authorisation.',
            explanation: 'The most-misunderstood browser security feature.',
            testing: 'Whether they frame CORS as access control vs readability policy.',
            commonWrong: 'Believing CORS blocks unauthorised callers.',
          },
          {
            kind: 'concept',
            question: 'How does the .NET 8 rate limiter work and which algorithm would you use for a login endpoint?',
            answer: 'AddRateLimiter registers policies (fixed window, sliding window, token bucket, concurrency) with a partitioner keying per user/IP; RequireRateLimiting applies per-route. For login, a sliding or fixed window per IP (plus per-account lockout) blunts credential stuffing; return 429 with Retry-After.',
            explanation: 'Built-in rate limiting knowledge.',
            testing: 'Do they know the .NET 8 feature vs third-party libraries.',
            commonWrong: 'Reaching for external libraries without knowing the built-in.',
          },
          {
            kind: 'concept',
            question: 'How do you handle secrets across dev/CI/prod without committing them?',
            answer: 'dotnet user-secrets in dev, Azure Key Vault (or AWS Secrets Manager) in prod reached via Managed Identity (DefaultAzureCredential handles both); CI reads via OIDC-federated credentials; rotation via Key Vault policies; no connection strings in appsettings, and secret scanning in the pipeline.',
            explanation: 'Secrets management workflow.',
            testing: 'Practical secrets discipline.',
            commonWrong: 'Environment variables as the final destination (they end up in process dumps and logs).',
          },
          {
            kind: 'scenario',
            question: 'Your SPA at https://app.contoso.com can make GETs but POSTs fail with a CORS error. Diagnose.',
            answer: 'Preflight for a POST with a non-simple Content-Type (application/json) or custom header is being rejected: UseCors must come before auth and the policy must explicitly allow the method/header; `*` with AllowCredentials is invalid — the origin must be exact.',
            explanation: 'Real CORS debugging.',
            testing: 'Whether they know preflight mechanics.',
            commonWrong: 'Adding a wildcard origin to "fix it".',
          },
          {
            kind: 'scenario',
            question: 'Your public API is being credential-stuffed at 10k requests/min. What layers do you add?',
            answer: 'Per-IP and per-account rate limiting (global sliding + strict auth partition), CAPTCHA/proof-of-work on suspicious flows, WAF rules, exponential lockout on failed attempts, and alerting/monitoring. Rate limiting is mitigation, not a cure; fix the credential-rotation strategy too.',
            explanation: 'Operations security under attack.',
            testing: 'Realistic defence in depth.',
            commonWrong: 'Only rate limiting without addressing login UX and account lockout.',
          },
          {
            kind: 'followup',
            question: 'Where do you enforce CSRF in a modern ASP.NET Core app, and does it matter for bearer-token APIs?',
            answer: 'Cookie-authenticated apps need it: SameSite=Strict/Lax plus antiforgery tokens (IAsyncAntiforgeryToken in minimal APIs, [ValidateAntiForgeryToken] in controllers) and careful CORS with credentials. Bearer-token APIs generally do not need CSRF — the token is not auto-sent by the browser — but XSS becomes the token-theft risk instead.',
            explanation: 'Cross-cutting security follow-up.',
            testing: 'Whether they know CSRF applies to cookie flows.',
            commonWrong: 'Adding CSRF tokens to a bearer-token API and calling it "more secure".',
          },
        ],
        sources: [
          { label: 'Enable CORS in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/security/cors' },
          { label: 'Rate limiting middleware (.NET 8+)', url: 'https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit' },
          { label: 'Key Vault configuration provider', url: 'https://learn.microsoft.com/en-us/aspnet/core/security/key-vault-configuration' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m9',
    title: 'Production Engineering',
    blurb: 'Logging, caching, background workers, HttpClientFactory, resilience with Polly, health checks and OpenTelemetry — running a .NET service in production.',
    lessons: [
      {
        id: 'dotnet-caching',
        title: 'Caching Patterns & Redis with .NET',
        priority: 'must',
        minutes: 15,
        summary:
          'Caching is a consistency-vs-latency trade: cache-aside is the default .NET pattern (local IMemoryCache or distributed IDistributedCache/Redis-backed) with explicit invalidation, stampede protection and a story for every cold, hot and poisoned entry.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A cache is a sticky note on your monitor: faster than the filing cabinet (the DB) but eventually stale. Cache-aside is: check the note first, go to the cabinet on a miss, write the note back. Invalidation is deciding when the note is no longer trustworthy — TTL is a timer, eviction is a purge.',
              },
              {
                type: 'p',
                text: 'Patterns: **cache-aside** (app reads cache, misses → DB → write cache), **write-through** (write DB and cache together), **write-behind** (async flush — risk of loss). .NET tooling: `IMemoryCache` (in-process, per-instance), `IDistributedCache` with Redis (shared, cross-instance), `HybridCache` (.NET 9, local + distributed with built-in stampede protection). Key challenges: **invalidation** (TTL, versioned keys, pub/sub), **stampede** (many misses on the same key after expiry — fix with singleflight/locking/Lazy), **poison entries** (cache a failure, not just a value).',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Cache-aside with stampede protection (HybridCache)',
                steps: [
                  { title: 'Read', detail: 'Check the local L1 (memory, microseconds) then the distributed L2 (Redis, ms). HybridCache handles both layers in one call.' },
                  { title: 'Miss', detail: 'A single-flight mechanism serialises concurrent loaders per key — one request computes, others await the same Task. Without it, N concurrent misses fire N DB queries (the stampede).' },
                  { title: 'Load & store', detail: 'Factory produces the value, cached with tags and TTL; the L2 write happens asynchronously so latency is local-first.' },
                  { title: 'Invalidate', detail: 'TTL for drift tolerance; explicit RemoveByTag for event-driven invalidation (e.g. tag "customer:{id}"); Redis pub/sub propagates removal across instances.' },
                  { title: 'Failure policy', detail: 'Cache errors are not endpoint errors: wrap the cache in a health-check + fallback (serve stale within a grace period) and always bound the memory (SizeLimit).' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// .NET 9 HybridCache — local + Redis + stampede protection built in
builder.Services.AddStackRedis(o => o.ConnectionString = redis);
builder.Services.AddHybridCache(o => o.DefaultEntryOptions = new HybridCacheEntryOptions
{
    Expiration = TimeSpan.FromMinutes(5),
    LocalCacheExpiration = TimeSpan.FromMinutes(1),
});

private async Task<Customer> GetCustomerAsync(HybridCache cache, Guid id, CancellationToken ct) =>
    await cache.GetOrCreateAsync($"customer:{id}", async token =>
        await db.Customers.AsNoTracking().SingleAsync(c => c.Id == id, token),
        tags: ["customers"]);

// Manual IDistributedCache (older pattern, no stampede protection)
private async Task<byte[]?> TryGetAsync(IDistributedCache dc, string key, CancellationToken ct) =>
    await dc.GetAsync(key, ct);

// Evict on change
await cache.RemoveByTagAsync(["customers", $"customer:{id}"]);`,
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Cache-aside lifecycle of one key',
                props: {
                  steps: [
                    { node: 'read request', packet: 'key', narration: 'Lookup L1 then L2', detail: 'Local memory first; Redis only on local miss, saving RTTs in the hot path.' },
                    { node: 'miss', packet: 'loader lock', narration: 'Single-flight: one loader per key', detail: 'Without it, a popular key expiring under load causes a thundering herd on the database.' },
                    { node: 'loader', packet: 'DB query', narration: 'Loads once, others await the same Task', detail: 'Stays within policy TTL; failure falls back to stale value where a grace period is configured.' },
                    { node: 'store & respond', packet: 'L1+L2 set', narration: 'Value cached locally and in Redis', detail: 'Tags allow targeted eviction; TTL is not the only invalidation channel.' },
                    { node: 'invalidation', packet: 'tag removal', narration: 'Write path or admin ops evict', detail: 'Redis pub/sub broadcasts the eviction to all instances, keeping L1s coherent.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'why',
                title: 'Why cache-aside is the .NET default',
                text: 'It keeps the DB authoritative, is simple to reason about under failures (a cache miss is just a slow read), and works with read-through/write-through mix-ins when needed. Write-through doubles write latency and risks write amplification; write-behind risks data loss on crash — both need a reason, while cache-aside needs only a TTL.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A realistic read path: product catalogue on HybridCache (Redis + in-memory) with tags per category; a write endpoint publishes `category:shoes` eviction, so every pod drops the entry; 60-second L1 keeps latency low while cross-instance coherency comes from pub/sub. Catalogue lookups use AsNoTracking projections into a small DTO so cached bytes stay tiny; a stale-while-revalidate grace period absorbs Redis outages gracefully.',
              },
              {
                type: 'qa',
                question: 'Cache stampede — how do you prevent it?',
                answer: 'Single-flight (one loader per key, others await the same Task — HybridCache does this), or a lock/`SemaphoreSlim(1,1)` per key, or jittered TTLs so keys do not all expire together, or a background refresher that updates popular keys before expiry.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Cache-aside = read cache, miss → DB → repopulate.',
                'Stampede / thundering herd = many concurrent misses on one key.',
                'Single-flight = deduplicating loaders per key.',
                'IDistributedCache = abstraction over shared cache (Redis).',
                'HybridCache = .NET 9 local+distributed cache with tags and stampede protection.',
                'Tag eviction = invalidate a group of keys at once.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Cache-aside: cache is fast-lookup, DB stays authoritative; on miss, load and repopulate.',
          'Protect against stampede: single-flight, jittered TTLs, or HybridCache’s built-in mechanism.',
          'HybridCache (.NET 9) unifies local + Redis with tags and lock-free single-flight.',
          'Evict by tag on writes and keep TTLs short enough to self-heal.',
          'Cache failures must degrade gracefully (stale with grace), not take the endpoint down.',
        ],
        terminology: [
          { term: 'Cache-aside', def: 'App reads cache, misses fetch DB and repopulate' },
          { term: 'Stampede', def: 'Concurrent misses on one key overloading the backing store' },
          { term: 'HybridCache', def: '.NET 9 caching abstraction with L1+L2 and tags' },
          { term: 'Tag eviction', def: 'Group invalidation by tag' },
        ],
        mentalModel:
          'Sticky note on the monitor: faster than the filing cabinet, but someone has to decide when it stops being trustworthy.',
        thirtySecondAnswer:
          'The .NET default is cache-aside: read the cache, on a miss load from the database and repopulate with a TTL — DB stays authoritative. IMemoryCache is per-instance; IDistributedCache (Redis-backed) is shared; HybridCache in .NET 9 unifies both with tags and built-in stampede protection (single-flight per key). Invalidation combines TTLs (self-healing), tag eviction on writes, and Redis pub/sub to propagate removals across pods. Failure policy: treat cache unavailability as degradation (stale with grace), never as an endpoint error, and bound memory with SizeLimit.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain caching patterns — cache-aside, write-through, write-behind — and where you would use each.',
            answer: 'Cache-aside: app reads cache, misses fetch DB, writes post-populate — default for read-heavy. Write-through: write cache and DB together — good for coherence, costs write latency. Write-behind: async flush — fast writes but data-loss risk. Choose by read/write ratio and consistency needs.',
            explanation: 'Foundational caching question.',
            testing: 'Do they know the trade-offs, not just the names.',
            commonWrong: 'Recommending write-behind without addressing durability.',
          },
          {
            kind: 'concept',
            question: 'What is a cache stampede and how do you prevent one?',
            answer: 'A popular key expires while N callers all miss and all fetch the DB simultaneously. Fixes: single-flight per key (HybridCache), SemaphoreSlim per key, jittered TTLs, background refresh to pre-warm. Also bound cache size and use graceful stale serving.',
            explanation: 'Real caching failure mode.',
            testing: 'Do they know the operational failure mode.',
            commonWrong: 'Just setting a longer TTL and hoping.',
          },
          {
            kind: 'concept',
            question: 'When would you prefer local cache over distributed, and how do you keep them coherent?',
            answer: 'Local (IMemoryCache) when data is static/rarely changes or per-instance views are acceptable — no network RTT. Distributed (Redis) for shared state across instances and scale-out. HybridCache gives both: local L1 + Redis L2 with pub/sub eviction keeping instances aligned.',
            explanation: 'Practical cache sizing.',
            testing: 'Do they understand coherence vs speed trade-offs.',
            commonWrong: 'Assuming local caches stay coherent without propagation.',
          },
          {
            kind: 'scenario',
            question: 'A hot product page is stale after a seller update for up to 5 minutes because of cache TTL. What do you change?',
            answer: 'Event-driven eviction: on seller update, publish a change event and have the cache layer (or Redis pub/sub) remove/refresh the product key/tag with a background revalidate (stale-while-revalidate) so users still get fast responses while the fresh value is fetched.',
            explanation: 'Invalidation design.',
            testing: 'Whether they reach for event-driven eviction over longer TTL.',
            commonWrong: 'Shortening the global TTL, which costs the DB traffic everywhere.',
          },
          {
            kind: 'scenario',
            question: 'Redis is down for 20 seconds in one region. Walk me through your design so customers are not aware.',
            answer: 'Treat the cache as optional: wrap in try/catch, serve stale from L1 (local copies) or from an in-process snapshot, fall back to DB with a rate-limited concurrency gate so a Redis outage does not become a DB meltdown via a stampede, and report through health checks/metrics.',
            explanation: 'Operational resilience.',
            testing: 'Do they design cache out with failure paths?',
            commonWrong: 'Caching being down = errors to customers.',
          },
          {
            kind: 'followup',
            question: 'How would you cache-aside a slow third-party API with rate limits, and keep it responsive?',
            answer: 'Cache with jittered TTLs and a single-flight lock per key, add a stale-while-revalidate grace so limits are never exceeded under concurrency, and use Polly rate-limit/deadlock/circuit-breaker policies in front. Optionally a background refresher keeping popular keys warm within the provider’s quota.',
            explanation: 'Third-party caching follow-up.',
            testing: 'Whether they compose caching + resilience.',
            commonWrong: 'Caching without a single-flight mechanism.',
          },
        ],
        sources: [
          { label: 'Distributed caching in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/performance/caching/distributed' },
          { label: 'HybridCache (.NET 9)', url: 'https://learn.microsoft.com/en-us/aspnet/core/performance/caching/hybrid' },
          { label: 'Memory caching', url: 'https://learn.microsoft.com/en-us/aspnet/core/performance/caching/memory' },
        ],
      },
      {
        id: 'dotnet-workers-httpfactory',
        title: 'Background Services & HttpClientFactory',
        priority: 'must',
        minutes: 14,
        summary:
          'BackgroundService is the long-running worker pattern the host starts and stops with the app; HttpClientFactory exists because raw `new HttpClient` inside a method is a socket-exhausting, DNS-stale bug factory. Both have concrete rules that prevent production incidents.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A BackgroundService is the night-shift crew: started with the building, works a loop, shut down gracefully when the lights turn off. HttpClientFactory is the company’s shared car pool with a maintenance schedule — instead of everyone buying their own car per trip (socket exhaustion, stale DNS) or keeping one forever (dying sockets).',
              },
              {
                type: 'p',
                text: '**BackgroundService** derives from `IHostedService`: you override `ExecuteAsync`, loop with a `CancellationToken`, and inject `IServiceScopeFactory` when you need scoped services per iteration. The host starts hosted services in registration order and `StopAsync` gives `HostOptions.ShutdownTimeout` (default 30s) for graceful drain. **HttpClientFactory**: typed clients (one class per endpoint) or named clients; pool `HttpMessageHandler`s with `PooledConnectionLifetime` (so DNS refreshes), Polly-based handlers (`AddStandardResilienceHandler` in .NET 8+) and request-scoped `HttpContext`. Never `new HttpClient` per call and never one long-lived instance in a singleton — both are bugs.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'A background worker that survives restarts and DNS changes',
                steps: [
                  { title: 'Host starts services', detail: 'IHostedService StartAsync runs in registration order; Kestrel comes up too. Failure in StartAsync prevents the app from starting (useful for consumers).' },
                  { title: 'ExecuteAsync loop', detail: 'Poll the queue/timer with CancellationToken; `try { } catch (Exception) { log; }` in the loop so one poison message does not kill the worker; sleep with `Task.Delay(delay, ct)` (not Thread.Sleep) so cancellation is responsive.' },
                  { title: 'Use IServiceScopeFactory per iteration', detail: 'Create a scope per unit of work so scoped services (DbContext) get a fresh instance and dispose when the scope closes — otherwise scoped deps are captured in a singleton and break.' },
                  { title: 'HttpClientFactory pooling', detail: 'One handler per named/typed client pooled for 2 minutes by default (`HandlerLifetime`); a new handler is created on demand; DNS + connection settings refresh because clients are not reused forever. Set `PooledConnectionLifetime` on SocketsHttpHandler for extra control.' },
                  { title: 'StopAsync drains', detail: 'On SIGTERM, the host cancels the token (in .NET 8, hosted services get graceful stop hooks); HostOptions.ShutdownTimeout is the budget to finish and dispose; long-running work needs its own checkpointing.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `public sealed class SyncWorker(
    IHttpClientFactory httpFactory,
    IServiceScopeFactory scopes,
    ILogger<SyncWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                using var s = scopes.CreateScope();
                var db = s.ServiceProvider.GetRequiredService<AppDbContext>();
                var http = httpFactory.CreateClient("upstream");
                http.Timeout = TimeSpan.FromSeconds(10);
                // process one unit of work...
                await Task.Delay(TimeSpan.FromSeconds(5), ct);
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { }
            catch (Exception ex) { log.LogError(ex, "iteration failed"); await Task.Delay(3000, ct); }
        }
    }
}

// Typed client + resilience in .NET 8+
builder.Services.AddHttpClient<IPricingClient, PricingClient>(c => c.BaseAddress = new Uri(cfg["Pricing"]!))
    .AddStandardResilienceHandler();  // Polly v8: retry, circuit breaker, timeout`,
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'HttpClientFactory under the hood',
                props: {
                  steps: [
                    { node: 'CreateClient("x")', packet: 'HttpClient', narration: 'Lightweight client from the pool', detail: 'Creating HttpClient is cheap — the expensive part (sockets/pooling) rides on the shared HttpMessageHandler.' },
                    { node: 'handler pool', packet: '2-min lifetime', narration: 'Handlers rotate to refresh DNS/connections', detail: 'Resolves the two classic bugs: socket exhaustion per-call and stale DNS on a forever-client.' },
                    { node: 'resilience handler', packet: 'Polly pipeline', narration: 'Retry + circuit breaker + timeout wrap the send', detail: 'In .NET 8 `AddStandardResilienceHandler` (Microsoft.Extensions.Http.Resilience) ships a vetted default pipeline.' },
                    { node: 'remote call', packet: 'response', narration: 'Sockets are pooled; connections reused', detail: 'HTTP/2 multiplexing and connection pools make concurrency cheap when handlers are shared.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'The two HttpClient anti-patterns',
                text: '`new HttpClient()` per call leaks sockets until TIME_WAIT and exhausts ephemeral ports under load. One static long-lived HttpClient serves stale DNS forever and can pin a dead connection. Both are solved by HttpClientFactory: pooled handlers with a short lifetime plus lightweight clients per call.',
              },
              {
                type: 'qa',
                question: 'Why create a DI scope inside a BackgroundService loop?',
                answer: 'The hosted service is itself a singleton, so its constructor dependencies are singleton-lived. Injecting a DbContext directly into a hosted service gives you a captured, stale, non-thread-safe context. Creating a scope per iteration resolves fresh, correctly-disposed scoped dependencies per unit of work.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A realistic worker topology in one app outbox processor: `BackgroundService` polling the outbox table every second (scope per message, Polly retries on publish, poison to a dead-letter row), a second worker that consumes a Redis Stream with `Channel<T>` between poll loop and processing to decouple IO from CPU. All outbound HTTP goes through typed clients with `AddStandardResilienceHandler` and short handler lifetimes so DNS changes propagate.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'IHostedService / BackgroundService = host-managed long-running components.',
                'IServiceScopeFactory = manual scopes for per-iteration DI.',
                'Typed client = typed wrapper over a named HttpClient with DI-bound configuration.',
                'HandlerLifetime = how long a pooled HttpMessageHandler lives before rotation.',
                'AddStandardResilienceHandler = .NET 8 Polly v8 default pipeline (retry + CB + timeout).',
              ] },
            ],
          },
        ],
        takeaways: [
          'BackgroundService runs a loop with a token; a scope per iteration keeps scoped services correct.',
          'One worker crash shouldn’t kill the loop: catch, log, back off, keep draining.',
          'Never `new HttpClient` per call and never one forever-client: use HttpClientFactory.',
          'HandlerLifetime / PooledConnectionLifetime refresh DNS and recycle sockets.',
          'AddStandardResilienceHandler (.NET 8) wires Polly v8 retry/circuit-breaker/timeout defaults.',
        ],
        terminology: [
          { term: 'BackgroundService', def: 'Hosted service base class with ExecuteAsync loop' },
          { term: 'Typed client', def: 'DI-registered wrapper over HttpClient per service' },
          { term: 'HandlerLifetime', def: 'Rotation window for pooled message handlers' },
          { term: 'Standard resilience handler', def: 'Preconfigured Polly pipeline for outgoing HTTP' },
        ],
        mentalModel:
          'BackgroundService = night-shift crew with a tokenised stop clock; HttpClientFactory = the shared car pool with a maintenance schedule instead of a different car per trip.',
        thirtySecondAnswer:
          'BackgroundService derives from IHostedService: the host starts it at boot, ExecuteAsync runs a loop controlled by the CancellationToken, and graceful shutdown relies on honouring that token and on HostOptions.ShutdownTimeout. The classic bug is injecting scoped services into the singleton worker — fix with IServiceScopeFactory per iteration. HttpClientFactory exists because `new HttpClient` per call exhausts sockets and a long-lived singleton client serves stale DNS: it pools HttpMessageHandlers with a configurable lifetime and stacks resilience handlers (Polly v8 via AddStandardResilienceHandler in .NET 8), so each call gets a lightweight client that reuses pooled connections correctly.',
        interview: [
          {
            kind: 'concept',
            question: 'How do you structure a long-running background worker in ASP.NET Core?',
            answer: 'A BackgroundService with an ExecuteAsync loop, CancellationToken-based exits, a scope per unit of work (IServiceScopeFactory), and try/catch around the loop so a poison message is logged and retried with backoff, not fatal. Poll timers use Task.Delay with the token, not Thread.Sleep.',
            explanation: 'Worker structure question.',
            testing: 'Do they know the lifetime and resilience pattern?',
            commonWrong: 'Injecting scoped DbContext directly into the worker constructor.',
          },
          {
            kind: 'concept',
            question: 'What problems does HttpClientFactory solve that `new HttpClient` or one static instance do not?',
            answer: 'Socket exhaustion (per-call) and stale DNS / dying connections (forever-client) both disappear: pooled handlers rotate on HandlerLifetime, connections are pooled, and typed/named clients carry DI-bound configuration. It also chains Polly/resilience handlers and logs HttpRequest-out automatically.',
            explanation: 'The reason the facade exists.',
            testing: 'Do they know the two anti-patterns precisely.',
            commonWrong: 'Believing HttpClient must be created per call because "that is the ASP.NET Core way".',
          },
          {
            kind: 'concept',
            question: 'How do you make sure a worker consumes messages correctly when it is also the app being scaled to N instances?',
            answer: 'Idempotency + distributed coordination: unique message keys, outbox/deduplication tables, a lease or queue consumer semantics (Redis Streams consumer groups, Kafka consumer groups, Service Bus competing consumers) so only one pod handles each message; consider per-shard parallelism and a poison/dead-letter table.',
            explanation: 'Scale-out worker design.',
            testing: 'Whether they think about N pods, not one.',
            commonWrong: 'Assuming a simple DB-polling worker is safe at N instances without lease/dedup logic.',
          },
          {
            kind: 'scenario',
            question: 'A background worker processes 100k messages/day but keeps throwing DbContext null/timeout errors intermittently. Diagnose.',
            answer: 'Likely one shared DbContext across iterations (captured in the singleton) or scope reuse between iterations. Check that a new IServiceScope is created and disposed per message; also look for a message handler that starts two awaited operations on the same context (parallel with Task.WhenAll).',
            explanation: 'Very common worker bug.',
            testing: 'Do they connect scope-per-iteration to stability.',
            commonWrong: 'Increasing DbContext pool size or adding lock; the lifetime pattern is the fix.',
          },
          {
            kind: 'scenario',
            question: 'You are calling a partner API that intermittently returns 503 and resets connections every few seconds. What do you configure?',
            answer: 'HttpClientFactory typed client with .AddStandardResilienceHandler (or explicit Polly pipeline): exponential backoff with jitter on 5xx, circuit breaker so you hold back while the partner is unhealthy, per-attempt and total timeout, and logging of retried paths. Rate limits if the partner throttles you.',
            explanation: 'Call-site resilience design.',
            testing: 'Do they reach for retries + breaker rather than try/catch sprawl.',
            commonWrong: 'Retrying forever or retrying non-idempotent POSTs blindly.',
          },
          {
            kind: 'followup',
            question: 'How does graceful shutdown work for a worker, and what could go wrong during SIGTERM in a container?',
            answer: 'The host cancels the CancellationToken and calls StopAsync on hosted services; the app has HostOptions.ShutdownTimeout (default 30s, configurable) to finish. In containers Kestrel also stops accepting new requests. Errors to avoid: ignoring the token, long un-interruptible loops, or work not checkpointed — you need idempotency when the container kills mid-flight.',
            explanation: 'Shutdown-path reality.',
            testing: 'Whether they think of shutdown and container signals.',
            commonWrong: 'Assuming cancellation is polite or that all in-flight messages complete.',
          },
        ],
        sources: [
          { label: 'Background services with IHostedService', url: 'https://learn.microsoft.com/en-us/aspnet/core/fundamentals/host/hosted-services' },
          { label: 'IHttpClientFactory usage guidelines', url: 'https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines' },
          { label: 'Standard resilience handler (Polly v8)', url: 'https://learn.microsoft.com/en-us/dotnet/core/resilience/http-resilience' },
        ],
      },
      {
        id: 'dotnet-resilience-observability',
        title: 'Retries, Circuit Breakers, Health Checks & OpenTelemetry',
        priority: 'must',
        minutes: 15,
        summary:
          'Resilience is policy, not try/catch: Polly (v8 in .NET 8+) formalises retries with jitter, circuit breakers, timeouts and rate limits. Health checks expose liveness/readiness; OpenTelemetry ships traces + metrics + logs from the runtime to a vendor-neutral backend.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A retry is trying the same shop again after they were closed for a moment. A circuit breaker is the shop assistant closing the door with a "back in 5 minutes" sign rather than 1,000 people queuing and knocking. A timeout is your own stop-watch rule. OpenTelemetry is the CCTV that shows you every trip the customer took — across all shops.',
              },
              {
                type: 'p',
                text: '**Polly** (now `Microsoft.Extensions.Resilience`/`Microsoft.Extensions.Http.Resilience` with Polly v8 in .NET 8) composes strategies: `Retry` (exponential + jitter, retry-on), `CircuitBreaker` (open/half-open/closed by failure ratio), `Timeout`, `RateLimiter`, `Hedging` (race a duplicate), `Fallback`. Pipelines are composed with `AddResiliencePipeline` or `AddStandardResilienceHandler` for HttpClient. **Health checks** (`AddHealthChecks`) distinguish liveness (`/healthz/live` — process alive) from readiness (`/healthz/ready` — dependencies reachable) and startup probes. **OpenTelemetry** (OTel .NET) exports traces, metrics and logs via OTLP to any backend; ASP.NET Core has built-in OTel instrumentation for Kestrel, EF Core, HttpClient, Redis.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'A resilient HTTP call in production',
                steps: [
                  { title: 'Total timeout', detail: 'Outermost timeout (e.g. HttpClient.Timeout or Policy.Timeout) covers the whole call. Timeouts inside retries apply per attempt (avoid retry storms).' },
                  { title: 'Retry with backoff + jitter', detail: 'Polly v8 Retry strategy: `UseJitter`, backoff options in .NET 8 (`RetryStrategyOptions.BackoffType = Exponential`), retry-on transient codes/exceptions. Only retry idempotent operations or provide a request key for de-duplication.' },
                  { title: 'Circuit breaker', detail: 'Minimum throughput, failure ratio and sampling duration decide when the circuit opens; the half-open state probes; while open, calls fail fast and the caller sees an unhealthy dependency signal.' },
                  { title: 'Hedging / rate limit', detail: 'Optional: hedge a duplicate when the first attempt is slow; rate-limiter protects the callee when it throttles (e.g. 429 with Retry-After).' },
                  { title: 'Observability', detail: 'Every strategy emits ActivityTags/retry metadata; traces show attempts, statuses and breaker state; logs capture retry policy events for post-incident analysis.' },
                ],
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'Circuit breaker states through an incident',
                props: {
                  steps: [
                    { node: 'closed', packet: 'normal flow', narration: 'Traffic passes, breaker watches failures', detail: 'Tracks MinimumThroughput, failure ratio over a sampling duration — a stable baseline matters, not every blip.' },
                    { node: 'open', packet: 'fail fast', narration: 'Dependent on failure threshold reached — break open', detail: 'Calls fail immediately without hitting the downstream; this is what stops cascading failures upstream.' },
                    { node: 'half-open', packet: 'probe', narration: 'One probe request after the break duration', detail: 'Single test call — success closes, failure stays open (with a fresh sampling window).' },
                    { node: 'closed again', packet: 'recover', narration: 'Traffic resumes once the downstream is healthy', detail: 'The break also gives the downstream breathing room to recover from a capacity problem.' },
                  ],
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Explicit pipeline (Polly v8)
builder.Services.AddResiliencePipeline("partner-api", b =>
    b.AddRetry(new RetryStrategyOptions<HttpResponseMessage>
        { MaxRetryAttempts = 3, BackoffType = DelayBackoffType.Exponential, UseJitter = true })
     .AddCircuitBreaker(new CircuitBreakerStrategyOptions<HttpResponseMessage>
        { FailureRatio = 0.5, MinimumThroughput = 20, SamplingDuration = TimeSpan.FromSeconds(30), BreakDuration = TimeSpan.FromSeconds(5) })
     .AddTimeout(TimeSpan.FromSeconds(5)));

// Or out-of-the-box for HttpClient
builder.Services.AddHttpClient<IPricingClient, PricingClient>(...)
    .AddStandardResilienceHandler();

// Health checks — readiness vs liveness
builder.Services.AddHealthChecks()
    .AddNpgSql(cs, tags: ["ready"])
    .AddRedis(redis, tags: ["ready"])
    .AddCheck<StaleCacheCheck>("cache-staleness", tags: ["ready"]);
app.MapHealthChecks("/healthz/live", new() { Predicate = _ => false }).ShortCircuit();
app.MapHealthChecks("/healthz/ready", new() { Predicate = c => c.Tags.Contains("ready") });

// OpenTelemetry wiring
builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService("orders-api"))
    .WithTracing(t => t.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation().AddEntityFrameworkCoreInstrumentation().AddOtlpExporter())
    .WithMetrics(m => m.AddAspNetCoreInstrumentation().AddRuntimeInstrumentation().AddOtlpExporter());`,
              },
              {
                type: 'qa',
                question: 'When do you add a retry policy, and when is it harmful?',
                answer: 'Retries help transient failures and idempotent operations; they hurt when operations are non-idempotent (double-charge), when the downstream is overloaded (retry storms amplify), or when retries run synchronously inside a user request and blow latency budgets. Always pair with jitter, bounded attempts, and circuit breaking.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A production .NET service ships: `AddStandardResilienceHandler` on every HttpClientFactory client, a shared `AddResiliencePipeline` for gRPC/DB calls where needed, `AddHealthChecks` with /live and /ready for the Kubernetes probes (readiness includes EF Core and Redis, liveness says only "process alive"), OTel exporters to OTLP with resource attributes (service.name, environment, version), and a Grafana/Jaeger/Seq stack that correlates traces via W3C traceparent propagated across HTTP and message-queue spans.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Polly v8 strategy = retry, circuit breaker, timeout, hedging, rate limiter, fallback.',
                'Circuit breaker states = closed / open / half-open.',
                'Hedging = racing a duplicate attempt when the first is slow.',
                'Standard resilience handler = preconfigured Polly v8 pipeline for HttpClient (.NET 8+).',
                'OTel resource / span / metric = the OTel vocabulary.',
                'W3C traceparent = the propagation header that stitches traces across services.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Resilience is composed policies — jittered retries, circuit breakers, timeouts — not ad-hoc try/catch.',
          'Circuit breaker: closed → open → half-open; open fails fast to contain cascading failures.',
          'Retry only idempotent operations and bound total latency with per-attempt + total timeouts.',
          'Health checks split liveness from readiness; readiness failing should stop traffic, liveness restarting the pod.',
          'OpenTelemetry traces/metrics/logs reach any backend via OTLP; ASP.NET Core instruments itself by default.',
        ],
        terminology: [
          { term: 'Circuit breaker', def: 'Fail fast when a dependency is unhealthy; probes to recover' },
          { term: 'Hedging', def: 'Racing a second attempt to hide tail latency' },
          { term: 'Readiness probe', def: 'Dependency-aware health gate before routing traffic' },
          { term: 'OTLP', def: 'OpenTelemetry protocol for exporting telemetry' },
        ],
        mentalModel:
          'Resilience is a queue-management playbook: retry after a short pause, close the door when the shop cannot serve, keep a stopwatch, and install CCTV to see exactly what happened.',
        thirtySecondAnswer:
          'Resilience with Polly v8 in .NET 8 composes strategies — jittered exponential retry, circuit breaker (closed → open → half-open), timeout, hedging, rate limiting — via AddResiliencePipeline or AddStandardResilienceHandler on HttpClientFactory clients. Retries need idempotent semantics and bounded total latency or they amplify outages. Health checks split liveness from readiness: /live says the process is alive (Kubernetes restarts it), /ready gates whether traffic should route (including EF/Redis). OpenTelemetry ships traces, metrics and logs over OTLP with built-in instrumentation for ASP.NET Core, HttpClient and EF Core, correlated with W3C traceparent propagation.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through a circuit breaker — states, thresholds and when you would tune it.',
            answer: 'Closed: requests pass while failure ratio and minimum throughput are tracked over a sampling duration. Open: fail fast without touching the downstream for a break duration. Half-open: a probe request checks recovery. Tune by callee behaviour — a flaky partner wants a shorter break; a stable dependency with a hard outage wants a longer sampling window so a single blip does not trip it.',
            explanation: 'Resilience internals question.',
            testing: 'Whether they know concrete parameters, not just the name.',
            commonWrong: 'Retrying forever or setting a breaker so sensitive it flaps.',
          },
          {
            kind: 'concept',
            question: 'Why is jitter important in retries?',
            answer: 'Without jitter, all callers retry on the same clock — a thundering herd amplifying an outage instead of spreading load. Jitter randomises the backoff; Polly v8 UseJitter gives it for free, and .NET 8 default resilience pipelines include it.',
            explanation: 'Practical retry hygiene.',
            testing: 'Do they know why jitter exists.',
            commonWrong: 'Fixed exponential backoff without jitter.',
          },
          {
            kind: 'concept',
            question: 'How do you distinguish liveness from readiness, and what happens on each in Kubernetes?',
            answer: 'Liveness: "process alive" — failing means Kubelet restarts the pod; must be near-free and dependency-free. Readiness: "I can serve" — failing removes the pod from the Service endpoints without restarting. .NET 8 AddHealthChecks with tags lets you split endpoints; `ShortCircuit()` stops the request at the health check for a fast no-auth response.',
            explanation: 'Operational health-check nuance.',
            testing: 'Do they know what each probe triggers.',
            commonWrong: 'Putting DB calls in the liveness probe (restarts the pod during DB maintenance).',
          },
          {
            kind: 'scenario',
            question: 'Your API occasionally hits 30-second timeouts against a partner API under load. Design a fix.',
            answer: 'Cap per-attempt timeout (e.g. 5s) and a total pipeline timeout, add a retry with jitter for transient failures, add a circuit breaker so sustained failures fail fast, and optionally hedge the first attempt by racing a duplicate. Check that request-scoped context (cancellation) propagates so client aborts cascade — CancellationToken flows through HttpClientFactory calls.',
            explanation: 'Latency tail problem.',
            testing: 'Whether they combine retries + breaker + timeouts coherently.',
            commonWrong: 'Only adding retries and calling it solved.',
          },
          {
            kind: 'scenario',
            question: 'In an incident, logs show an endpoint failing with intermittent 503s from a dependency but the circuit breaker never opened. Why might it not have?',
            answer: 'The breaker needs minimum throughput over a sampling duration; if the failures are sparse relative to successful calls the ratio never crosses the threshold, or if you implemented retry alone it absorbs the failures. Add observability on breaker state (OTel metrics) and tune FailureRatio/MinimumThroughput; sometimes the right answer is hedging or a lower latency budget rather than a stricter breaker.',
            explanation: 'Operational breaker debugging.',
            testing: 'Whether they can reason about thresholds in practice.',
            commonWrong: 'Assuming a breaker opens on any error.',
          },
          {
            kind: 'followup',
            question: 'How do you correlate a user-facing failure back across multiple services in a trace?',
            answer: 'W3C traceparent propagates via HTTP headers and messaging metadata; ASP.NET Core, HttpClient and most clients emit spans automatically with OTel. Enrich the root span with business attributes (order id, tenant) via Activity.Source tags, then query by the order id or the trace id returned in the error response (ProblemDetails extensions) to jump straight to the failed span.',
            explanation: 'Observability drill-down.',
            testing: 'Whether they can drive incident tracing end-to-end.',
            commonWrong: 'Grep-based log correlation without trace ids.',
          },
        ],
        sources: [
          { label: 'Resilience strategies (Polly v8)', url: 'https://learn.microsoft.com/en-us/dotnet/core/resilience/resilience-strategy-design-patterns' },
          { label: 'Health checks in ASP.NET Core', url: 'https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks' },
          { label: 'OpenTelemetry in .NET', url: 'https://learn.microsoft.com/en-us/dotnet/core/diagnostics/observability-with-otel' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m10',
    title: 'Testing & Deployment',
    blurb: 'xUnit, mocking, WebApplicationFactory integration tests, and container/CI-CD strategies — how .NET code is verified and shipped.',
    lessons: [
      {
        id: 'dotnet-testing',
        title: 'xUnit, Mocking & Integration Tests',
        priority: 'good',
        minutes: 12,
        summary:
          'xUnit drives .NET testing with per-test instances and shared fixtures; Moq/NSubstitute fake dependencies, and WebApplicationFactory boots your real app for integration tests against a real host with in-memory or containerised dependencies.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A unit test is a lab bench: one component, fake inputs, deterministic outcome. A fixture is a lab with shared equipment set up once for many benches. WebApplicationFactory is a scale model of the whole factory — every machine built, but powered by test inputs instead of live suppliers.',
              },
              {
                type: 'p',
                text: '**xUnit**: `[Fact]`/`[Theory]`+`InlineData`/`MemberData`, a fresh test class instance per test (isolation), `IClassFixture<T>`/` ICollectionFixture<T>` for shared expensive setup, and parallel-by-default execution per collection. **Mocking**: Moq, NSubstitute, or the source-gen-friendly `Moq.Protected`; fakes are for seams (external service, clock, signer) not value objects. **WebApplicationFactory** boots the real `Program` (with `InternalsVisibleTo` or partial class adjustment), replaces dependencies with a custom DI configuration, runs real middleware, routing, auth and serialisation — one integration test beats five unit tests of glue code.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'An integration test with WebApplicationFactory',
                steps: [
                  { title: 'Factory boots Program', detail: '`WebApplicationFactory<Program>` calls the app’s Program.Main logic; test configuration can be injected via WithWebHostBuilder + UseEnvironment("Testing").' },
                  { title: 'Replace dependencies', detail: 'ConfigureTestServices swaps DbContext (SQLite in-memory or Testcontainers Postgres), fake clock, fake message publisher — real DI container with surgical replacements.' },
                  { title: 'CreateClient', detail: 'Returns an HttpClient that skips TCP sockets (in-memory transport), so auth headers can be set per request or via a test bearer handler.' },
                  { title: 'Test', detail: 'Send real HTTP requests through real middleware including auth, validation and ProblemDetails — catching integration bugs unit tests cannot see.' },
                  { title: 'Cleanup', detail: 'ICollectionFixture for a shared container/DB across tests; dispose at end; parallel execution must consider per-test isolation.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `#if DEBUG && TESTS
public partial class Program { }    // expose Program for WebApplicationFactory<Program>
#endif

public sealed class OrdersApiTests(OrdersApiFactory factory) : IClassFixture<OrdersApiFactory>
{
    [Fact]
    public async Task Post_creates_order_and_returns_location()
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new("Bearer", factory.TestToken());

        var resp = await client.PostAsJsonAsync("/api/orders", new { Sku = "X", Qty = 2 });
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        Assert.NotNull(resp.Headers.Location);
    }
}

public sealed class OrdersApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        b.UseEnvironment("Testing");
        b.ConfigureTestServices(services =>
        {
            services.RemoveAll<AppDbContext>();
            services.AddDbContext<AppDbContext>(o => o.UseSqlite("Data Source=test.db"));
            services.AddSingleton<IClock>(new FakeClock(new DateTime(2025, 1, 1)));
        });
    }
}`,
              },
              {
                type: 'callout',
                tone: 'tip',
                title: 'What to fake, what not to fake',
                text: 'Fake: external HTTP (WireMock.Net for live contract fidelity), clocks (IClock), token issuers, message publishers. Do not fake: EF Core (use a real database in Testcontainers), mapping (Automapper-free, plain methods), or anything where the fake reimplements the logic. A mock asserting internal call order is a code-smell — test behaviour, not chatter.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical .NET repo has: unit tests for pure logic (domain, pricing, string manipulation) with a fast xUnit suite; integration tests with WebApplicationFactory against Testcontainers Postgres + WireMock for third parties, run in CI on PR; and a thin smoke layer post-deploy calling real endpoints on staging. Test containers keep parity with prod DB behaviour; query-count assertions catch EF N+1 regressions in review.',
              },
              {
                type: 'qa',
                question: 'Why is xUnit test-class-per-test a feature, not a bug?',
                answer: 'Each test gets a fresh instance, so instance state cannot leak between tests — isolation by default. Shared expensive state goes in IClassFixture/collection fixtures, where you must be explicit about parallelism.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Fact/Theory = xUnit deterministic / parameterised test.',
                'ClassFixture = shared setup across tests in one class.',
                'WebApplicationFactory = in-memory host of the real app for integration tests.',
                'Testcontainers = real dependencies (Postgres, Redis) in Docker per test run.',
                'WireMock.Net = stub HTTP server for third-party contract testing.',
                'ConfigureTestServices = surgically substitute DI services in the test host.',
              ] },
            ],
          },
        ],
        takeaways: [
          'xUnit creates a fresh instance per test; fixtures share expensive state explicitly.',
          'Mock only real seams — clocks, external HTTP, publishers — not logic or mappers.',
          'WebApplicationFactory runs the real middleware, routing and auth in-memory.',
          'ConfigureTestServices swaps DI dependencies surgically; Testcontainers gives real databases.',
          'Parallelism is on by default — design fixtures accordingly or disable per collection.',
        ],
        terminology: [
          { term: 'xUnit', def: 'Test framework with per-test instances and Theory parameterisation' },
          { term: 'WebApplicationFactory', def: 'In-memory host running the full app pipeline' },
          { term: 'Testcontainers', def: 'Dockerised real dependencies for integration tests' },
          { term: 'WireMock', def: 'Stub HTTP server verifying third-party contracts' },
        ],
        mentalModel:
          'Unit test = lab bench; fixture = shared lab; WebApplicationFactory = scale model of the whole factory on test power.',
        thirtySecondAnswer:
          'xUnit is the .NET default test framework: Fact/Theory tests, a fresh class instance per test (isolation), and class/collection fixtures for shared expensive setup. Moq or NSubstitute fake genuine seams — external HTTP, clocks, publishers — while real logic should be exercised; mocking internal chatter is a smell. WebApplicationFactory boots the real Program with the real middleware, routing, auth and serialisation, replacing only what the test needs via ConfigureTestServices and ideally running Testcontainers databases so integration behaviour matches production.',
        interview: [
          {
            kind: 'concept',
            question: 'What is the difference between a unit test and an integration test, and what belongs in each?',
            answer: 'Unit tests cover pure logic in isolation with fakes — fast, deterministic. Integration tests boot the real app (WebApplicationFactory) with real dependencies (Testcontainers) and exercise middleware, routing, auth, DB and serialisation — slower, catches wiring bugs. Rule of thumb: unit tests outnumber integration but integration tests catch more valuable bugs per test.',
            explanation: 'Testing strategy question.',
            testing: 'Do they understand the cost/benefit split.',
            commonWrong: 'Mocking EF Core and claiming high coverage.',
          },
          {
            kind: 'concept',
            question: 'How does WebApplicationFactory work under the hood?',
            answer: 'It creates a HostApplicationBuilder using the app’s Program (via InternalsVisibleTo or a partial-class shim), injects test configuration, and lets ConfigureTestServices add/replace DI registrations before building. CreateClient uses an in-memory transport (no socket), so requests run through the real pipeline minus the TCP/network layer.',
            explanation: 'Plumbing knowledge.',
            testing: 'Do they understand the in-memory transport.',
            commonWrong: 'Thinking the test client goes over real HTTP.',
          },
          {
            kind: 'concept',
            question: 'When is mocking wrong, and what is the alternative?',
            answer: 'Wrong: mocking EF Core, the DI container, private methods, or anything where you reimplement logic; mocking call order rather than behaviour. Alternative: Testcontainers for real databases, WireMock for third-party HTTP contracts, and behaviour-focused assertions (status code, DB state) rather than interaction verification.',
            explanation: 'Mocking discipline.',
            testing: 'Whether they can call out over-mocking.',
            commonWrong: 'Tests that break on any refactor because they assert internals.',
          },
          {
            kind: 'scenario',
            question: 'CI runs 300 unit tests and 30 integration tests; integration is flaky because the DB state leaks between tests. How do you make it deterministic?',
            answer: 'Reset strategy: per-test database/schema (Testcontainers per class, or a test migration + transaction rollback per test), collection fixtures to serialise tests sharing one container, and deterministic seed data. Avoid global mutable state; disable parallel execution only for the collection that genuinely shares state.',
            explanation: 'Practical test isolation.',
            testing: 'Do they know real isolation patterns.',
            commonWrong: 'Retrying the test until it passes (flaky-hiding) or deleting asserts.',
          },
          {
            kind: 'scenario',
            question: 'How would you test an endpoint that authorises with a JWT and calls a third-party API?',
            answer: 'WebApplicationFactory with a test-only authentication handler (or a locally signed JWT the test handler accepts), WireMock.Net stubbing the third party with recorded contracts, and assertions on the response plus the stubbed interaction (times called, payload shape). Keep the real JwtBearer config for a separate smoke test against staging IdP.',
            explanation: 'Realistic integration test design.',
            testing: 'Whether they can compose auth + external fakes.',
            commonWrong: 'Faking the JWT middleware away, bypassing authorisation tests.',
          },
          {
            kind: 'followup',
            question: 'How do you keep a large test suite fast enough for PRs?',
            answer: 'Layered runs: fast unit suites always run in PR; integration tests run in PR too but parallelised per class with Testcontainers sharing one worker DB where safe; nightly full regression including performance smoke. Use xUnit parallelisation, `dotnet test --filter` for targeted runs, and test impact analysis if the repo is large.',
            explanation: 'Suite-scale follow-up.',
            testing: 'Pragmatic CI thinking.',
            commonWrong: 'Only nightly integration tests — bugs found a day late.',
          },
        ],
        sources: [
          { label: 'Integration tests with WebApplicationFactory', url: 'https://learn.microsoft.com/en-us/aspnet/core/test/integration-tests' },
          { label: 'Unit test best practices', url: 'https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices' },
          { label: 'Testcontainers for .NET', url: 'https://learn.microsoft.com/en-us/dotnet/aspire/testing/overview' },
        ],
      },
      {
        id: 'dotnet-deployment',
        title: 'Containers & CI/CD for .NET',
        priority: 'good',
        minutes: 12,
        summary:
          'A .NET container is multi-stage: build in the SDK image, ship a runtime or AOT binary; CI builds, tests and publishes an image; CD rolls or canaries it. The decisions that matter are image base, publish mode, and how config+secrets reach each environment.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'A multi-stage Dockerfile is a factory with a workshop (SDK image, full of tools) and a showroom (runtime image, clean and light). CI is the conveyor belt — every commit builds, tests and tags; CD is the delivery driver that rolls the new build onto the fleet one truck at a time.',
              },
              {
                type: 'p',
                text: 'Publish modes: **framework-dependent** (needs runtime in the image — `mcr.microsoft.com/dotnet/aspnet:8.0`), **self-contained** (bundles the runtime, larger image), **trimmed self-contained** (smaller, reflection care needed), and **native AOT** (fast cold start, reflection-hostile). **Multi-stage Dockerfile**: build in `sdk:8.0`, copy `/app/publish` to `aspnet:8.0` — drops the SDK (~110 MB final vs ~720 MB). **CI/CD**: GitHub Actions/Azure DevOps build → test (`dotnet test`) → publish → scan (Trivy) → push with a digest tag → deploy (Helm/Manifest/App Service/K8s). Config comes from environment variables + secret managers, not baked files; migrations run as a pre-deploy step.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'Typical .NET CI pipeline',
                steps: [
                  { title: 'Restore + build', detail: '`dotnet restore` resolves NuGet; `dotnet build` compiles. Cache the NuGet cache (`~/.nuget/packages`) to cut minutes off CI.' },
                  { title: 'Test', detail: '`dotnet test --collect:"XPlat Code Coverage"`; integration tests use Testcontainers (Docker sidecar on the runner).' },
                  { title: 'Publish', detail: '`dotnet publish -c Release` with chosen RID/options; multi-stage Dockerfile alternatively builds inside the container with `--build-arg`).' },
                  { title: 'Scan + push', detail: 'Vulnerability scan (Trivy/Docker scout), SBOM generation, push with an immutable digest tag — no `latest` in prod.' },
                  { title: 'Deploy', detail: 'Kubernetes rolling update with readiness gates (health checks gate traffic), or App Service slot swap (warm-up → swap), or VM image. Migrations run before rollout; DB backward-compatible changes matter for zero-downtime deploys.'},
                ],
              },
              {
                type: 'code',
                lang: 'dockerfile',
                code: `FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY nuget.config *.csproj ./  # restore early, cache-friendly
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
USER app        # non-root best practice
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "Orders.Api.dll"]`,
              },
              {
                type: 'qa',
                question: 'Why is config in Kubernetes delivered as environment variables rather than appsettings in the image?',
                answer: 'Environment-specific values (endpoints, feature flags, secrets references) must come from the deployment target, not from a baked file. `IConfiguration` reads env vars with high precedence and Key Vault references can be injected via SecretProvider CSI mounts or Managed Identity — you get one image, many environments.',
              },
              {
                type: 'callout',
                tone: 'why',
                title: 'One image, many environments',
                text: 'The discipline is a single immutable image promoted across dev/staging/prod with config injected at runtime (env vars + secret manager references). This keeps artefacts identical, makes rollbacks trivial (re-point to the previous digest), and avoids "works in dev" config drift baked into different images.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical team ships on GitHub Actions: PR runs `dotnet build` + `dotnet test` (unit + integration with Testcontainers in service containers); main builds a multi-stage image, Trivy-scans it, pushes to ACR with an immutable tag, then a Helm upgrade (or az containerapp update) deploys to staging, and a manual approval promotes to prod. App Service paths run on a staging slot with health-check warm-up then swap; Kubernetes paths gate on /healthz/ready before removing old pods. Migrations ship as a job before deployment.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Multi-stage Dockerfile = SDK builder stage + light runtime stage.',
                'Framework-dependent vs self-contained = expecting host runtime vs bundling it.',
                'Native AOT = precompiled self-contained binary (fastest cold start).',
                'Immutable digest tag = push-by-hash rather than `latest` for rollback safety.',
                'Slot swap / rolling update = deployment strategies that respect readiness gates.',
                'Backward-compatible migration = DB change that tolerates both old and new app versions.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Build in the SDK image, ship the runtime image (or an AOT binary) — never the SDK.',
          'Publish modes: framework-dependent, self-contained, trimmed, native AOT.',
          'CI: restore → build → test → publish → scan → push with an immutable tag.',
          'Config and secrets come from the deploy target, not the image; one image across envs.',
          'Migrations must be backward-compatible for zero-downtime rollouts.',
        ],
        terminology: [
          { term: 'Multi-stage build', def: 'Docker build that drops tooling from the final image' },
          { term: 'Slot swap', def: 'App Service blue-green-like promotion with warm-up' },
          { term: 'Readiness gate', def: 'Deployment stage waiting for health checks' },
          { term: 'Digest tag', def: 'Immutable image reference for rollback-safe deploys' },
        ],
        mentalModel:
          'Workshop (SDK) builds; showroom (runtime) serves. CI is the conveyor; CD is the driver who rolls trucks out one at a time and can recall them.',
        thirtySecondAnswer:
          'A modern .NET container is multi-stage: build with dotnet publish inside the SDK image, copy the publish output into the small aspnet runtime image (or a native AOT binary), run non-root, and read config from environment variables plus a secret manager reference. CI restores, builds, tests (Testcontainers for real DBs), publishes, scans, and pushes with an immutable digest tag; CD deploys via rolling update or slot swap gated on readiness health checks, with a migration job beforehand and backward-compatible schema changes so zero-downtime deploys work.',
        interview: [
          {
            kind: 'concept',
            question: 'Walk me through a production Dockerfile for an ASP.NET Core API.',
            answer: 'Multi-stage: sdk:8.0 restores and publishes to /app/publish; final image is aspnet:8.0 (or native AOT base), non-root user, minimal env vars, ENTRYPOINT dotnet. Keep restore in a cached layer, avoid `latest` tags, add health checks.',
            explanation: 'Ops-critical build skill.',
            testing: 'Whether they know why the SDK image is not shipped.',
            commonWrong: 'One-stage image, 600MB+ and slow cold starts.',
          },
          {
            kind: 'concept',
            question: 'What does Native AOT give you, and when is it worth it?',
            answer: 'Native AOT produces a self-contained native binary — much smaller image, fast cold start, lower memory — but reflection and dynamic code emission (Expression.Compile, some serializers) must be trimming-safe; library compatibility matters. Worth it for serverless/CLI/edge; regular services usually prefer framework-dependent for patch-by-image-rebuild convenience.',
            explanation: 'Publishing-mode trade-off.',
            testing: 'Do they know the limits beyond "it\'s faster".',
            commonWrong: 'Blanket AOT without checking trimming compatibility.',
          },
          {
            kind: 'concept',
            question: 'How do you handle database migrations safely in CI/CD?',
            answer: 'Run migrations as a pre-deploy job with a lock, keep backward-compatible schema changes (expand → migrate → contract) so old pods keep working during a rolling update, and gate the app rollout on migration success. Never run migrations from every app instance at startup at scale.',
            explanation: 'Deployment safety.',
            testing: 'Real migrations in CI/CD.',
            commonWrong: 'Database.Migrate() on startup in a multi-replica deployment.',
          },
          {
            kind: 'scenario',
            question: 'A new release introduced intermittent 502s on the second pod of three. What deployment-related causes do you check?',
            answer: 'Readiness probe misconfigured (pod gets traffic before warm-up complete), Kestrel not bound to the port expected by the probe, or the pod not reading env config (e.g. wrong port/protocol). Also check graceful shutdown (SIGTERM handling) if 502s occur during rollout, and slot-swap warm-up if App Service.',
            explanation: 'Deployment debugging.',
            testing: 'Practical rollout debugging.',
            commonWrong: 'Repeating the rollout hoping it fixes itself.',
          },
          {
            kind: 'scenario',
            question: 'You need one image across dev/staging/prod but secrets differ. How does ASP.NET Core config handle it?',
            answer: 'One immutable image; config providers deliver environment-specific values at runtime: env vars (IIS/K8s/AKS), Key Vault references via Managed Identity (Secrets CSI or AddAzureKeyVault with secret refresh), and optional overrides for appsettings.{Environment}.json where you control the environment — with secrets excluded from the image.',
            explanation: 'Environment isolation.',
            testing: 'Do they connect config providers to deploy targets.',
            commonWrong: 'Baking appsettings.Production.json into the image and relying on env suffix.',
          },
          {
            kind: 'followup',
            question: 'How do you make a canary deployment of a .NET service?',
            answer: 'Route a small traffic slice (K8s ingress/Service mesh weights, or App Service deployment slots) to the new version, gate on error rate/latency metrics (promote or roll back automatically), share the same DB with backward-compatible schema. Tools: Argo Rollouts, Azure Front Door/Container Apps revisions, Istio/NGINX weights.',
            explanation: 'Advanced rollout follow-up.',
            testing: 'Whether they think about metrics-gated rollouts.',
            commonWrong: 'Canary without shared DB compatibility or metrics trigger.',
          },
        ],
        sources: [
          { label: 'Containerize a .NET app', url: 'https://learn.microsoft.com/en-us/dotnet/core/docker/build-container' },
          { label: 'GitHub Actions for .NET', url: 'https://learn.microsoft.com/en-us/dotnet/devops/dotnet-build-github-actions' },
          { label: 'Zero-downtime deployments', url: 'https://learn.microsoft.com/en-us/azure/architecture/example-scatter/deploy-zero-downtime' },
        ],
      },
    ],
  },
  {
    id: 'dotnet-m11',
    title: 'Architecture',
    blurb: 'Clean Architecture layers, repository/UoW debates, CQRS + mediator, SOLID with concrete C# examples, and monolith vs microservices.',
    lessons: [
      {
        id: 'dotnet-clean-arch',
        title: 'Clean Architecture & Layering',
        priority: 'must',
        minutes: 16,
        summary:
          'Dependencies point inward: Domain ← Application ← Infrastructure/Web. The point is testable business logic with swappable externalities — repositories, ORMs, brokers live behind interfaces at the boundary. Monolith-first with modular boundaries beats premature microservices.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'Think of a restaurant: the kitchen (Domain) knows recipes and food rules; the front-of-house (Application) runs the flow of orders; suppliers and delivery apps (Infrastructure) plug in from outside. The kitchen has no idea what brand of delivery app exists — that’s dependency inversion, and it’s why the menu (business rules) survives a supplier change.',
              },
              {
                type: 'p',
                text: '**Clean Architecture**: concentric layers with dependencies pointing inward. **Domain** holds entities, value objects, invariants, domain events — no framework references. **Application** holds use cases (services/handlers, ports defining `IRepository`, `IClock`) and orchestrates. **Infrastructure** implements ports with EF Core, Redis, HttpClients, broker publishers. **Presentation** (API layer) is thin. The rule: **Application/Domain never reference Infrastructure**; Infrastructure references them. .NET implementation is typically 3–4 projects with project references enforcing the direction.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'diagram',
                id: 'clicktree',
                title: 'Clean Architecture layering in a .NET solution',
                props: {
                  root: {
                    name: 'Program.cs / Composition Root',
                    note: 'The only place Infrastructure and Application meet — DI wires interfaces to implementations; everything else stays inward-pointing.',
                    children: [
                      { name: 'Domain', note: 'Entities, value objects, domain events, invariants. No EF, no ASP.NET, no HttpClient. Must compile on a console project — that is the test for purity.',
                        children: [
                          { name: 'Order (entity)', note: 'Business invariants inside (cannot ship unpaid, statuses validate transitions). EF Core ignores or maps carefully.' },
                          { name: 'Money (value object)', note: 'readonly record struct with validation and arithmetic - a great interview example.' },
                        ] },
                      { name: 'Application', note: 'Use cases / handlers (MediatR or plain services), ports (IOrderRepository, IPaymentGateway, IUnitOfWork), validation, transaction scripts.', },
                      { name: 'Infrastructure', note: 'Implements ports using EF Core, Redis, brokers, HttpClients. Migrations live here; DbContext is a persistence detail, not a domain type.',
                        children: [
                          { name: 'Repositories', note: 'Encapsulate queries and persistence for aggregates — see the debate in the next section.' },
                          { name: 'Outbound adapters', note: 'Publisher, storage client, clock, resiliency.' },
                        ] },
                      { name: 'Presentation (API)', note: 'Controllers / minimal endpoints; validation, mapping to commands; must not contain business rules.' },
                    ],
                  },
                },
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Domain — pure, no framework references
public sealed class Order
{
    private readonly List<OrderLine> _lines = [];
    public Guid Id { get; private set; } = Guid.NewGuid();
    public OrderStatus Status { get; private set; } = OrderStatus.Draft;
    public IReadOnlyList<OrderLine> Lines => _lines;
    public decimal Total => _lines.Sum(l => l.LineTotal);

    public void Ship()
    {
        if (Status is not OrderStatus.Paid)
            throw new DomainException("Cannot ship an unpaid order.");
        Status = OrderStatus.Shipped;
        Raise(new OrderShipped(Id));
    }
}

// Application port — Infrastructure implements it
public interface IOrderRepository
{
    Task<Order?> GetAsync(Guid id, CancellationToken ct);
    Task AddAsync(Order order, CancellationToken ct);
}

// Infrastructure — EF Core implementation used by a use case
public sealed class ShipOrderHandler(IOrderRepository repo, IUnitOfWork uow)
{
    public async Task HandleAsync(Guid orderId, CancellationToken ct)
    {
        var order = await repo.GetAsync(orderId, ct) ?? throw new NotFoundException();
        order.Ship();                      // invariant lives in the domain
        await uow.SaveChangesAsync(ct);
    }
}`,
              },
              {
                type: 'callout',
                tone: 'compare',
                title: 'Monolith vs microservices — decision factors',
                text: 'Microservices buy independent deployability, failure isolation, polyglot persistence and organisational scaling — at the cost of distributed transactions (sagas/outbox), network failure modes, contract versioning, and heavy DevOps. Start with a **modular monolith**: one deployable, clean in-process module boundaries (separate namespaces/projects, no module reaching into another’s tables), then split only when a module’s scaling, team ownership or deployment cadence genuinely diverges. In interviews, the strong answer names the costs first, not the benefits.',
              },
              {
                type: 'qa',
                question: 'Why does Clean Architecture insist Infrastructure references inward?',
                answer:
                  'So business rules do not know about EF Core, Redis or a broker — making the domain unit-testable with no DB and letting you swap persistence/brokers without touching use cases. Interface (port) definitions live with the caller; concrete adapters live outward. This is Dependency Inversion plus the onion rule.',
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical .NET solution: `Orders.Domain` (entities, value objects, domain events), `Orders.Application` (handlers, ports, MediatR behaviours for validation/logging/transactions), `Orders.Infrastructure` (EF Core repository implementations, Redis, a publisher), `Orders.Api` (composition root + endpoints). Tests: fast domain unit tests (no mocking needed — invariants are just object behaviour), application tests with in-memory fakes of ports, one thin integration suite at the API/DB boundary. Teams enforcing "no EF types in Domain" via an architecture test (NetArchTest.Rules / ArchUnitNET) prevent drift.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Dependency rule = dependencies point inward; Domain knows nothing.',
                'Port = interface owned by the Application layer (IRepository, IGateway).',
                'Adapter = Infrastructure implementation of a port.',
                'Composition root = the single DI wiring point (Program.cs).',
                'Domain event = in-process announcement that something happened in the domain.',
                'Architecture test = NetArchTest/ArchUnitNET rules enforcing layer boundaries in CI.',
              ] },
            ],
          },
        ],
        takeaways: [
          'Dependencies point inward: Domain ← Application ← Infrastructure/Presentation.',
          'Ports are interfaces owned by the application; Infrastructure supplies adapters.',
          'Composition root is the single place where all layers meet (Program.cs).',
          'Prefer modular monolith with clean module boundaries over premature microservices.',
          'Enforce the rule with architecture tests in CI, not code review alone.',
        ],
        terminology: [
          { term: 'Clean Architecture', def: 'Concentric layers with inward-pointing dependencies' },
          { term: 'Port', def: 'Interface defined by the inner layer, implemented outward' },
          { term: 'Composition root', def: 'Where concrete types are wired to ports (Program.cs)' },
          { term: 'Domain event', def: 'In-process event announcing a domain occurrence' },
        ],
        mentalModel:
          'A restaurant: kitchen (Domain) with the recipes, front-of-house (Application) running orders, suppliers and delivery apps (Infrastructure) plugging in from outside — the kitchen never learns their brands.',
        thirtySecondAnswer:
          'Clean Architecture stacks layers with dependencies pointing inward: Domain holds entities and invariants with zero framework references; Application holds use cases and ports (IRepository, IGateway); Infrastructure implements those ports with EF Core, Redis, brokers; the API layer is thin; and Program.cs is the single composition root wiring everything. The benefit is testable business logic and swappable externalities — verified automatically by architecture tests in CI. For deployment shape, prefer a modular monolith with hard module boundaries and move to microservices only when scaling, ownership or deployment cadence genuinely diverge, remembering you then inherit sagas, outbox and network failure modes.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain the dependency rule in Clean Architecture and what each layer contains.',
            answer: 'Dependencies point inward. Domain: entities, value objects, invariants, events — no framework. Application: use cases/handlers, ports, validation, orchestration. Infrastructure: EF Core, Redis, brokers, ports implementations. Presentation: endpoints. Program.cs is the composition root. Anything that would require Infrastructure in Domain is placed behind a port.',
            explanation: 'Core architecture question.',
            testing: 'Do they reason about the rule, not just recite rings.',
            commonWrong: 'Saying Domain "can reference Application" or putting repositories in the outer layer only.',
          },
          {
            kind: 'concept',
            question: 'Why is the repository pattern controversial, and when is a repository actually worth it?',
            answer: 'Against: with EF Core, DbContext IS already a repository+UoW; generic repositories leak LINQ and add ceremony; repositories become a dumping ground of query methods that duplicate what projection queries do better. For: when you encapsulate aggregate persistence across EF and non-EF sources, when you need a seam for testing domain logic, or when persistence is genuinely pluggable. Pragmatic answer: use DbContext in handlers for simple cases; use repositories for aggregate boundaries in richer domains.',
            explanation: 'The most common real-world debate.',
            testing: 'Whether they have an opinion with reasons.',
            commonWrong: 'Defending repositories dogmatically or dismissing them as "always unnecessary".',
          },
          {
            kind: 'concept',
            question: 'Unit of Work with EF Core — do you need an explicit IUnitOfWork?',
            answer: 'Usually no: DbContext already implements UoW semantics (one transaction per SaveChanges). An explicit IUnitOfWork is justified only when coordinating multiple persistence mechanisms or when handlers must not see EF types. In Clean Architecture, a thin IUnitOfWork port in Application that hides SaveChanges is a common compromise — keep it small.',
            explanation: 'Pragmatic DDD/Clean judgement.',
            testing: 'Do they know EF Core semantics well enough to spot duplication.',
            commonWrong: 'Wrapping every EF Core call in IUnitOfWork without adding value.',
          },
          {
            kind: 'scenario',
            question: 'Your 60-project "Clean" solution has 20 repositories, each exposing 30 methods. What is wrong and what do you change?',
            answer: 'Repository bloat: query-method sprawl duplicates the ORM and pushes every new requirement into the Infrastructure layer. Move to use-case-shaped query methods (handlers own projection queries against DbContext with AsNoTracking), narrow repositories only around aggregate persistence, and prune unused methods. Introduce MediatR-style handlers and CQRS split if read/write paths already diverged.',
            explanation: 'Architecture smell diagnosis.',
            testing: 'Whether they recognise over-abstracted code.',
            commonWrong: 'Doubling down with an "IRepositoryFactory" or generic repository with dynamic LINQ.',
          },
          {
            kind: 'scenario',
            question: 'Your leadership wants to break a modular monolith into microservices because "the codebase is big". How do you respond?',
            answer: 'Check the actual drivers: independent deployability per team, divergent scaling needs, regulatory isolation, or a genuinely different runtime. If the driver is only size, modularisation gives most benefits at a fraction of cost. Propose a strangler migration: extract modules with hard in-process boundaries first, identify the one or two with divergent dynamics, and only split those with outbox/sagas, contract tests, and team ownership.',
            explanation: 'Realistic architecture advice.',
            testing: 'Whether they know when microservices pay.',
            commonWrong: 'Recommending microservices for scale or "cleanliness" only.',
          },
          {
            kind: 'followup',
            question: 'How do you verify Clean Architecture boundaries mechanically instead of by review?',
            answer: 'Architecture tests with NetArchTest.Rules/ArchUnitNET: assert Domain does not reference Microsoft.EntityFrameworkCore/Net.Http, Application does not reference Infrastructure namespaces, Infrastructure only implements ports. Run in CI as part of the test suite so violations fail the build.',
            explanation: 'Tooling-based follow-up.',
            testing: 'Whether they know modern enforcement tools.',
            commonWrong: 'Relying on code review alone, which inevitably drifts.',
          },
        ],
        sources: [
          { label: 'Clean Architecture reference app (.NET)', url: 'https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures' },
          { label: 'Architectural principles in .NET', url: 'https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles' },
          { label: 'Microservices in .NET guidance', url: 'https://learn.microsoft.com/en-us/dotnet/architecture/microservices/' },
        ],
      },
      {
        id: 'dotnet-cqrs',
        title: 'CQRS & Mediator Patterns',
        priority: 'must',
        minutes: 14,
        summary:
          'CQRS separates write models (commands) from read models (queries); in-process via MediatR or message-based; mediator gives you a pipeline for cross-cutting behaviours. Apply it deliberately — a CRUD endpoint does not need a command and a query.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'CQRS is a restaurant with a chef who writes the recipe (command) and a waiter who reads the menu (query) — different rooms, different skills. MediatR is the front-desk dispatching every order envelope to its handler; behaviours are the aprons you can put on every handler (validation, logging, transactions) without touching them.',
              },
              {
                type: 'p',
                text: '**CQRS** = Command Query Responsibility Segregation: commands change state and return little (an ID/void); queries return data and change nothing. Full CQRS synchronises two models with events (projections); **in-process CQRS** keeps one DbContext but splits handler intent. **Mediator** (MediatR is the library, `IPipelineBehavior` the hook) sits between controllers and handlers: request → pipeline behaviours → handler; you add validation/logging/transaction behaviours once. CQRS + mediator gives you transactional outbox, idempotency, authorisation and caching as first-class pipeline stages.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'What happens internally',
            blocks: [
              {
                type: 'steps',
                title: 'A command through the mediator pipeline',
                steps: [
                  { title: 'Controller/endpoint sends the command', detail: '`IMediator.Send(new ShipOrder(orderId))` — the request is a record, the handler is its only consumer. Nothing about HTTP leaks into the handler.' },
                  { title: 'Pipeline behaviours run', detail: 'Registration order matters: logging → validation (FluentValidation) → authorisation → transaction → performance stopwatch. A validation failure short-circuits: no handler call, no open transaction.' },
                  { title: 'Handler executes', detail: 'Loads aggregate(s) via repositories/DbContext, calls domain methods (invariants inside), SaveChanges publishes domain events (interceptor/outbox).' },
                  { title: 'Response', detail: 'Command returns id or result; queries go via a different path (AsNoTracking + projection to DTO) so read and write code do not tangle.' },
                ],
              },
              {
                type: 'code',
                lang: 'csharp',
                code: `// Commands and queries as records
public sealed record ShipOrder(Guid OrderId) : IRequest<Guid>;
public sealed record GetOrderSummary(Guid OrderId) : IRequest<OrderSummary?>;

// Handler + pipeline behaviours registered once
builder.Services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssemblyContaining<ShipOrder>();
    cfg.AddOpenBehavior(typeof(LoggingBehavior<,>));
    cfg.AddOpenBehavior(typeof(ValidationBehavior<,>));
    cfg.AddOpenBehavior(typeof(TransactionBehavior<,>));
});

public sealed class ShipOrderHandler(IOrderRepository repo, IUnitOfWork uow) : IRequestHandler<ShipOrder, Guid>
{
    public async Task<Guid> Handle(ShipOrder cmd, CancellationToken ct)
    {
        var order = await repo.GetAsync(cmd.OrderId, ct) ?? throw new NotFoundException();
        order.Ship();                     // invariants live in the domain
        await uow.SaveChangesAsync(ct);
        return order.Id;
    }
}

// Cross-cutting via IPipelineBehavior
public sealed class ValidationBehavior<TReq, TRes>(IValidator<TReq>[] validators) : IPipelineBehavior<TReq, TRes> where TReq : notnull
{
    public async Task<TRes> Handle(TReq request, RequestHandlerDelegate<TRes> next, CancellationToken ct)
    {
        if (validators.Length == 0) return await next();
        var result = await Task.WhenAll(validators.Select(v => v.ValidateAsync(request, ct)));
        var failures = result.SelectMany(r => r.Errors).Where(f => f is not null).ToList();
        if (failures.Count > 0) throw new ValidationException(failures);
        return await next();
    }
}`,
              },
              {
                type: 'callout',
                tone: 'warn',
                title: 'CQRS overkill — the real cost',
                text: 'A CRUD endpoint wrapped in a command, a mediator dispatch and a pipeline gains ceremony with no benefit: three files where one method did the job. Reserve CQRS for use cases with real flow logic (state transitions, side effects, validation across aggregates) or when read/write latency and scaling genuinely diverge. If you cannot say why it is a command, it is just a method.',
              },
              {
                type: 'diagram',
                id: 'picker',
                title: 'Command, query, or plain method?',
                props: {
                  options: ['Command (mediator)', 'Query (projection)', 'Plain service method', 'Sagas / event flow'],
                  scenarios: [
                    { scenario: 'A simple CRUD PUT that updates one field on an owned row, validated by DataAnnotations.', correct: 2, explanation: 'Plain service method or direct endpoint logic. A command + mediator + pipeline adds three files and an abstraction layer with zero business value for a field update.', wrong: { 0: 'Ceremony without benefit — no cross-cutting pipeline needed.', 1: 'It mutates state; using a query would be a lie.', 3: 'No event-driven or multi-aggregate semantics to orchestrate.' } },
                    { scenario: 'Ship an order: validate paid state, decrement stock, publish a domain event, notify shipping.', correct: 0, explanation: 'Command via mediator: rich business flow, pipeline behaviours for validation/transaction/logging, domain events routed in-process or via outbox.', wrong: { 1: 'It mutates state, so it must be a command; a projection would be read-only.', 2: 'The flow has real invariant enforcement, side effects and events — a plain method would tangle them into one blob.', 3: 'No distributed or long-running orchestration required here.' } },
                    { scenario: 'A dashboard needing an aggregate of 50k orders with a dozen columns, sorted and paged.', correct: 1, explanation: 'Query path: AsNoTracking projection to a DTO, paged at SQL level, often backed by a read-optimised index or materialised view. CQRS shines because reads and writes diverge in shape and scaling.', wrong: { 0: 'It does not mutate state — a command would be the wrong shape.', 2: 'A generic "service method" would encourage shared mutable state and slow, tracked, entity-shaped reads.', 3: 'No orchestration; it is a pure read.' } },
                    { scenario: 'A multi-service checkout that must deduct stock in inventory, place the order, and eventually refund on failure.', correct: 3, explanation: 'Not a simple command: it is a distributed flow needing a saga (orchestration or choreography) with compensating actions and an outbox for reliable messaging.', wrong: { 0: 'A single command cannot atomically coordinate multiple services without a distributed transaction, which you should not reach for.', 1: 'It mutates data across services; a query is the wrong tool.', 2: 'A plain method would hide cross-service choreography and failure handling.' } },
                  ],
                },
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A typical modern ASP.NET Core app: minimal API endpoints dispatch commands via MediatR; pipeline behaviours do validation (FluentValidation), authorisation, a single transaction per command, and structured logging; queries hit `AsNoTracking` projections directly through a `IQueryExecutor` or a small `IReadOnlyDbContext`. Domain events collected in handlers are saved in an outbox table by a `SaveChangesInterceptor` and flushed by a BackgroundService to a broker — so command handling never calls the publisher inline.',
              },
              {
                type: 'qa',
                question: 'Why do CQRS reads and writes often diverge?',
                answer: 'Their shapes differ: commands need aggregate loading + invariants (DbContext tracked entities); queries need projections of a few columns (AsNoTracking, joins, pagination, materialised views). One shared read model forces compromise shapes and slower writes; splitting unlocks read-optimised indices and caching at different TTLs.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'Command = intent to change state; returns little.',
                'Query = request for data; no side effects.',
                'IPipelineBehavior = cross-cutting behaviour around every handler.',
                'MediatR = the mediator library (and now commercial-licensed — alternatives exist).',
                'Transactional outbox = durable row written in the same tx, flushed to a broker by a worker.',
                'Projection = read-model materialised from events or queries.',
              ] },
            ],
          },
        ],
        takeaways: [
          'CQRS separates write models (commands, invariants) from read models (projections).',
          'Mediator pipelines centralise validation, authorisation, transactions and logging.',
          'Reserve commands for real flows; CRUD deserves a plain method.',
          'Domain events ship through an outbox table, never inline in a transaction.',
          'Licence note: MediatR went commercial — consider Wolverine/Mediate or plain handler dispatch.',
        ],
        terminology: [
          { term: 'CQRS', def: 'Separate command (write) and query (read) responsibilities' },
          { term: 'Mediator', def: 'In-process dispatcher between endpoints and handlers' },
          { term: 'Pipeline behaviour', def: 'Reusable middleware step around every handler' },
          { term: 'Outbox', def: 'Durable message table written transactionally with the change' },
        ],
        mentalModel:
          'Chef (command) and waiter (query) are different rooms; the front desk (mediator) dispatches envelopes to handlers, and behaviours are aprons you can put on every handler.',
        thirtySecondAnswer:
          'CQRS splits write paths (commands — change state, enforce invariants, return an id/void) from read paths (queries — return projections, no side effects). In-process it is usually implemented with a mediator (MediatR or hand-rolled): each request is a record dispatched to a single handler, and pipeline behaviours (validation, authorisation, transaction, logging) wrap every handler. The pragmatic bar: if a use case has real flow, side effects or cross-aggregate invariants, make it a command; if a read has a divergent shape or scaling need, make it a query with AsNoTracking projection; otherwise keep a plain method. Full CQRS with separate models uses an outbox + projections, and MediatR’s move to commercial licensing means hand-rolling or alternatives are worth considering.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain CQRS and the role of a mediator.',
            answer: 'CQRS separates commands (mutate state, enforce invariants, return little) from queries (return data, no side effects), so each path can take the shape that suits it. The mediator decouples senders from handlers and provides a pipeline (IPipelineBehavior) to apply validation, authorisation, transactions and logging uniformly. Full CQRS adds separate, event-synced read models)',
            explanation: 'Core architecture question.',
            testing: 'Do they know both in-process and full CQRS.',
            commonWrong: 'Treating "CQRS" as necessarily meaning two databases.',
          },
          {
            kind: 'concept',
            question: 'When would you NOT use a mediator, and what is the trade-off?',
            answer: 'Simple CRUD and thin endpoints gain nothing from a command + mediator + behaviour stack — three files instead of one method, an indirection layer, and licence cost (MediatR is now commercial). Trade-off of using it: uniform cross-cutting behaviour and testable handlers versus ceremony and DI churn. Hand-rolled handler dispatch or Wolverine are alternatives.',
            explanation: 'Pragmatic architecture judgement.',
            testing: 'Whether they can justify, not just default.',
            commonWrong: '"Always MediatR" as reflex architecture.',
          },
          {
            kind: 'concept',
            question: 'How does a transactional outbox work, and why is it preferred over publishing after SaveChanges?',
            answer: 'The handler adds an event/outbox row inside the same transaction as its entity changes; a background reader (or Debezium/CDC) publishes and marks sent, with retries. Publishing after SaveChanges (or in code) risks losing the event on a crash or publishing before commit — the outbox makes the side effect exactly-once-ish with idempotent consumers.',
            explanation: 'The production-grade CQRS extension.',
            testing: 'Whether they know the durable-messaging pattern.',
            commonWrong: 'Publishing inline in the transaction (the broker sees the message before the DB commits).',
          },
          {
            kind: 'scenario',
            question: 'A team wants to introduce MediatR and one class per CRUD endpoint. What do you recommend?',
            answer: 'Push back by value: plain service methods or direct endpoint logic for simple CRUD; commands for flows with real invariants and side effects; queries for divergent read shapes. Suggest a pilot: two commands and one query, measure the ceremony. If they still want it, consider Wolverine or a tiny hand-rolled dispatcher to avoid the licence cost.',
            explanation: 'Pragmatic team guidance.',
            testing: 'Whether they can scale a pattern by value, not fashion.',
            commonWrong: 'Either endorsing blanket CQRS or banning it.',
          },
          {
            kind: 'scenario',
            question: 'A command handler mutates an aggregate and raises a domain exception. Two requests race and both pass the in-memory check. What do you do?',
            answer: 'Rely on the persistence layer, not only in-process checks: an optimistic concurrency token on the aggregate (rowversion) makes the second SaveChanges throw DbUpdateConcurrencyException; handle it with a retry or a domain-specific resolution (reject, re-read, re-apply). Optionally add a unique constraint that encodes the business rule so the DB enforces it no matter who writes.',
            explanation: 'Concurrency + CQRS realism.',
            testing: 'Whether they reach past in-memory checks.',
            commonWrong: 'Adding locks around the handler or trusting memory checks alone.',
          },
          {
            kind: 'followup',
            question: 'How would you evolve from in-process CQRS to full CQRS with separate read models?',
            answer: 'Start by identifying reads whose load exceeds their write shape (dashboards, reporting) and move them to materialised views or a separate read database fed by the outbox; keep command handlers unaware (they already publish events). Add an idempotent projector worker, version projections, and rebuild-from-source strategies for schema changes. The API surface can stay unchanged while infrastructure shifts.',
            explanation: 'Migration path follow-up.',
            testing: 'Whether they can plan architecture evolution.',
            commonWrong: 'Big-bang rewrite into two databases with no outbox or projector strategy.',
          },
        ],
        sources: [
          { label: 'CQRS pattern', url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs' },
          { label: 'Mediator pattern', url: 'https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/what-is-mediator' },
          { label: 'Event-driven architecture', url: 'https://learn.microsoft.com/en-us/azure/architecture/guide/event-driven-architecture/edg-overview' },
        ],
      },
      {
        id: 'dotnet-solid',
        title: 'SOLID with Concrete C# Examples',
        priority: 'must',
        minutes: 13,
        summary:
          'SRP: one reason to change. OCP: add without modifying. LSP: subtypes must not surprise. ISP: many small interfaces beat one fat one. DIP: depend on abstractions. Each one has a concrete C# smell and a concrete fix — the interview test is applying them, not reciting them.',
        sections: [
          {
            id: 'simple',
            title: 'What is this, simply',
            blocks: [
              {
                type: 'analogy',
                text: 'SRP: a Swiss-army knife does everything and is hard to sharpen. OCP: adding a new dish should not rewiring the kitchen, just plug in a new station. LSP: a substitute must behave like the thing it replaced. ISP: nobody needs 50 channels on their TV remote. DIP: depend on the menu, not the actual chef, when ordering.',
              },
              {
                type: 'p',
                text: '**SRP**: a class should have one reason to change (order handler does not log and email). **OCP**: extend by adding types (new discount via a strategy, not a switch case). **LSP**: a subtype must honour the contract (no throwing `NotSupportedException` from an "implementation"). **ISP**: many small interfaces (`IReadableRepository`, `IWritableRepository`) instead of one fat one. **DIP**: depend on abstractions (`IPaymentGateway`) not concretions — this is the DI you already use.',
              },
            ],
          },
          {
            id: 'internals',
            title: 'Concrete C# examples',
            blocks: [
              {
                type: 'code',
                lang: 'csharp',
                code: `// SRP violation → fix
public sealed class OrderService // does pricing, saving, emailing, logging — 4 reasons to change
public sealed class OrderPricingService { /* pricing only */ }
public sealed class OrderNotifier { /* emails/queues */ }
public sealed class OrderRepository { /* persistence only */ }

// OCP — strategy, not switch
public interface IDiscount { bool Applies(Customer c); decimal Apply(decimal total); }
public sealed class LoyalDiscount(decimal pct) : IDiscount { /* ... */ }
public sealed class PromoCodeDiscount(string code) : IDiscount { /* ... */ }
// PriceCalculator takes IEnumerable<IDiscount> — new discount = new class, no switch edit

// LSP violation
public sealed class ReadOnlyOrders : IOrderRepository
{
    public Task AddAsync(Order o, CancellationToken ct) => throw new NotSupportedException(); // LSP break
}
// Fix: split ISP — IReadOnlyOrders vs IWritableOrders; consumers depend on only what they use

// ISP — the fat repository smell
public interface IRepository<T> { Get(); GetAll(); Add(); Update(); Delete(); Query(); Count(); }  // too fat
public interface IReadable<T> { ValueTask<T?> FindAsync(Guid id, CancellationToken ct); }
public interface IWritable<T> { Task AddAsync(T entity, CancellationToken ct); }

// DIP — already natural with DI
public sealed class CheckoutHandler(IPaymentGateway gateway, IShippingCalculator ship) : ICheckoutHandler { ... }`,
              },
              {
                type: 'qa',
                question: 'Give me a concrete LSP violation in real code.',
                answer: 'A base class method whose contract is "returns existing or null" being overridden by a subclass that throws when item not found, or a `Circle`/`Square` inheritance where setting width changes height. Both break the caller’s assumptions set by the base type — the type hierarchy must not require callers to special-case a subtype.',
              },
              {
                type: 'diagram',
                id: 'steppedflow',
                title: 'How DIP + ISP + DI compose in a .NET app',
                props: {
                  steps: [
                    { node: 'Handler', packet: 'depends on interface', narration: 'Depends on IPaymentGateway, not StripeGateway', detail: 'DIP: business logic names abstractions; concrete types are chosen at the edges.' },
                    { node: 'DI container', packet: 'maps interface → impl', narration: 'Registration picks the implementation per environment', detail: 'Keyed services or a factory can choose at runtime; the code does not change.' },
                    { node: 'Infrastructure adapter', packet: 'implements port', narration: 'Concrete gateway implements the narrow contract', detail: 'ISP keeps the contract small: only what the actual business flow uses.' },
                    { node: 'Tests', packet: 'fake port', narration: 'Same abstraction swapped for a fake', detail: 'The payoff: business logic is testable without the third-party API.' },
                  ],
                },
              },
              {
                type: 'callout',
                tone: 'why',
                title: 'Why SOLID in a .NET interview',
                text: 'It is not religion — it is a vocabulary for code smells they can diagnose from code. The best answer names the smell ("this class has 4 responsibilities"), applies one principle to fix it, and says when to stop ("a two-field record does not need an interface"). Over-abstracted code is a real problem in modern .NET codebases — SOLID without cost-awareness becomes a factory factory.',
              },
              {
                type: 'table',
                headers: ['Principle', 'Smell', 'C# fix'],
                rows: [
                  ['S — one reason to change', 'A class named Service with 800 lines doing pricing, email, DB', 'Split: PricingService, MailPublisher, Repository'],
                  ['O — open/closed', '`switch (providerType)` growing every release', 'Strategy + DI (`IEnumerable<IPricingStrategy>`)'],
                  ['L — Liskov', 'An impl that throws NotImplemented for one member', 'Split interface (ISP), honour contracts'],
                  ['I — interface segregation', 'IRepository<T> with 15 members used in pairs', 'IReadable<T>, IWritable<T>, IDeletable<T>'],
                  ['D — dependency inversion', '`new StripeGateway()` inside a handler', 'Constructor-injected IPaymentGateway'],
                ],
              },
            ],
          },
          {
            id: 'realworld',
            title: 'Real-world usage',
            blocks: [
              {
                type: 'p',
                text: 'A code-review example: an `OrderService` with pricing, persistence and notification in one class. Applying SOLID: split Pricing (pure function, unit-testable), Repository (EF Core, integration-testable), Notifier (publishes events — outbox), and wire into the handler through interfaces. Net effect: smaller change blast radius, tests that do not mock 10 things, and a domain that survives Stripe → Adyen swaps. Overreach check: a 5-line service does not need 4 interfaces.',
              },
            ],
          },
          {
            id: 'terminology',
            title: 'Terminology check',
            blocks: [
              { type: 'list', items: [
                'SRP = single reason to change per type.',
                'OCP = extend by adding types, not editing existing ones.',
                'LSP = subtypes honour the base contracts.',
                'ISP = consumers depend on small, focused interfaces.',
                'DIP = depend on abstractions; DI wires concretes.',
                'Strategy = OCP realised through typed behaviours.',
              ] },
            ],
          },
        ],
        takeaways: [
          'SRP: one reason to change — pricing, persistence, notification live apart.',
          'OCP: add a strategy class, not a new switch arm.',
          'LSP: no subtype surprises — no throwing "not supported" from a contract.',
          'ISP: small interfaces (IReadable/IWritable) beat one fat repository.',
          'DIP is just DI done right — business logic names abstractions.',
        ],
        terminology: [
          { term: 'SRP', def: 'Single Responsibility Principle' },
          { term: 'OCP', def: 'Open/Closed Principle' },
          { term: 'LSP', def: 'Liskov Substitution Principle' },
          { term: 'ISP', def: 'Interface Segregation Principle' },
          { term: 'DIP', def: 'Dependency Inversion Principle' },
        ],
        mentalModel:
          'SOLID as a lens, not a checklist: find the smell (switch arms, throwing subtypes, fat repositories, new-concrete in logic), apply one principle precisely, stop when further abstraction costs more than it buys.',
        thirtySecondAnswer:
          'SRP: one reason to change — pricing, persistence and notification are separate types. OCP: extend with new strategy classes instead of growing switches. LSP: subtypes must not surprise callers with exceptions or changed semantics. ISP: consumers depend only on the narrow interface they use — IReadable and IWritable instead of one fat repository. DIP: business code names abstractions and DI wires concretes. In practice I apply them when I see the smell — a God-class, a switch arm per provider, an interface whose implementations throw — and I stop when further abstraction adds cost without value.',
        interview: [
          {
            kind: 'concept',
            question: 'Explain SOLID with a concrete C# example for each principle.',
            answer: 'SRP: split OrderService into PricingService, Repository, Notifier. OCP: an IEnumerable<IDiscount> strategy replaces a switch. LSP: no implementation that throws for a base-contract member — split the interface instead. ISP: IReadable<T>/IWritable<T> instead of a fat IRepository<T>. DIP: handler takes IPaymentGateway; DI binds it.',
            explanation: 'The canonical principles question.',
            testing: 'Do they apply, not recite.',
            commonWrong: 'Definitions without examples, or "use interfaces everywhere".',
          },
          {
            kind: 'concept',
            question: 'How does LSP differ from implementing an interface correctly?',
            answer: 'Correct implementation satisfies the signature; LSP additionally requires behaviour: semantics, exception contracts, invariants, not throwing for inputs the base type accepted. A method that compiles but changes semantics (throws NotSupported, returns a different kind of null, violates ordering) is a valid compile but an LSP violation.',
            explanation: 'Nuanced principle.',
            testing: 'Whether they know LSP is about observable behaviour.',
            commonWrong: 'Citing syntax-only compliance as LSP.',
          },
          {
            kind: 'concept',
            question: 'When does SOLID actually hurt?',
            answer: 'When applied as ceremony: interfaces with one implementation everywhere, factories-of-factories, ISP splits that produce 2-member interfaces nobody reuses, DIP applied to value objects. The rule: abstract only real seams, keep domain types small and concrete, and let tests dictate where mocking is actually needed.',
            explanation: 'Real-world caution.',
            testing: 'Whether they have a nuanced view, not a checklist.',
            commonWrong: 'All-or-nothing answers on either extreme.',
          },
          {
            kind: 'scenario',
            question: 'You see `if (provider == "stripe") ... else if (provider == "adyen") ... else ...` sprinkled through a service. What do you recommend?',
            answer: 'Introduce a strategy: `IPaymentGateway` implementations registered in DI (or keyed services for selection at runtime), the service receiving `IEnumerable<IPaymentGateway>` or using a factory. New providers plug in; the switch disappears. Also check that cross-provider differences (retries, idempotency keys) belong in the adapter, not in scattered conditionals.',
            explanation: 'Concrete OCP refactoring.',
            testing: 'Whether they can turn a smell into a design.',
            commonWrong: 'A factory with a switch that now just moves the smell.',
          },
          {
            kind: 'scenario',
            question: 'Your team wants to add a "notification" concern to every handler. What is the most SOLID, least invasive way?',
            answer: 'A pipeline behaviour (if using MediatR) or an ASP.NET Core endpoint filter/middleware at the boundary — a cross-cutting concern is not a responsibility of business handlers. Publish domain events with an outbox worker for durable notifications instead of inlining SendEmail in every handler.',
            explanation: 'Cross-cutting concern placement.',
            testing: 'Do they know the right layer, not just more interfaces.',
            commonWrong: 'Adding INotificationService as a constructor dependency to every handler.',
          },
          {
            kind: 'followup',
            question: 'Given `class Service { A a; B b; C c; D d; }` with four injected services, how do you know whether it violates SRP?',
            answer: 'Look past dependency count — the signal is change-driver cohesion: do these four change together for the same business reason? If they form one use case (e.g. validation, mapping, persistence all serving one command), it might be a fine orchestrator. If they change at different cadences or for different owners, split by reason to change, not by count of dependencies.',
            explanation: 'Subtle judgement follow-up.',
            testing: 'Whether they reason about change drivers, not metrics.',
            commonWrong: 'Counting dependencies and declaring violation mechanically.',
          },
        ],
        sources: [
          { label: 'SOLID principles in C#', url: 'https://learn.microsoft.com/en-us/archive/msdn-magazine/2017/february/msdn-magazine-solid-the-solid-principles-of-object-oriented-design' },
          { label: 'Object-oriented design principles', url: 'https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles' },
          { label: 'Design patterns in .NET', url: 'https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/' },
        ],
      },
    ],
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// Curriculum authored for the dotnet track. Diagram blocks use SteppedFlow,
// PickerSim and ClickTree; see src/components for registered components.
// ═══════════════════════════════════════════════════════════════════════════
