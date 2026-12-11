import { registerDiagram } from '@/lib/components'
import { SteppedFlow } from '@/components/diagrams/SteppedFlow'
import { ClickTree } from '@/components/diagrams/ClickTree'
import { PickerSim } from '@/components/diagrams/PickerSim'

/** Diagram ids that lesson data can reference. */
registerDiagram('steppedflow', SteppedFlow)
registerDiagram('flow', SteppedFlow)
registerDiagram('clicktree', ClickTree)
registerDiagram('picker', PickerSim)
