// Minimal typings for foliate-js's overlayer.js.
export interface DrawOptions {
  color?: string
}
export type DrawFunction = (rects: DOMRect[], options?: DrawOptions) => SVGElement
export class Overlayer {
  static highlight: DrawFunction
}
