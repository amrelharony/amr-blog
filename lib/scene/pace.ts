/** Trades resolution for speed, and says when even that isn't enough. */
export class Pace {
  /** Share of the full resolution to draw at. */
  quality = 1;
  // Average milliseconds per frame, the same before the last drop in quality, and
  // whether the browser rather than the device sets the speed.
  private average = 16;
  private before = 0;
  private held = false;
  private slow = 0;

  /**
   * Takes the milliseconds since the last frame. "resize" asks for a redraw at the new
   * quality, and "rest" for a sharp still picture, which only makes sense once the scene
   * has `settled`.
   */
  check(passed: number, settled: boolean): "fine" | "resize" | "rest" {
    if (passed < 400) this.average += (passed - this.average) * 0.05;
    this.slow = passed > 24 && passed < 400 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow <= 45) return "fine";
    if (settled && this.average > (this.held || this.quality <= 0.5 ? 50 : 90)) {
      this.quality = 1;
      this.slow = 0;
      return "rest";
    }
    if (!this.held && this.before && this.average > this.before * 0.88) {
      // Fewer pixels didn't help: the browser itself is holding frames back, as phones
      // do to save power. Sharp and steady is better than blurred and steady.
      this.held = true;
      this.quality += 0.17;
    } else if (!this.held && this.quality > 0.5) {
      this.before = this.average;
      this.quality -= 0.17;
    } else return "fine";
    this.slow = 0;
    return "resize";
  }
}
