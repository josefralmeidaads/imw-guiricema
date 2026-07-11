export interface SchedulePdfRow {
  serviceDate: Date
  weekdayLabel: string
  functionLabel: string
}

export interface RenderSchedulePdfInput {
  personName: string
  monthLabel: string
  rows: SchedulePdfRow[]
}

export interface SchedulePdfRendererPort {
  render(input: RenderSchedulePdfInput): Promise<Buffer>
}
