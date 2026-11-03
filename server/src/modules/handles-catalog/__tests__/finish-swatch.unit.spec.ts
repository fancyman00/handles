import { finishSwatchSvg, finishSwatchUrl } from "../finish-swatch"

describe("finish swatch", () => {
  it("draws catalogue finishes and refuses unknown ones", () => {
    expect(finishSwatchSvg("matte-gold")).toContain("Золото брашированное")
    expect(finishSwatchSvg("<script>")).toBeNull()
    expect(finishSwatchUrl("nope")).toBeNull()
    expect(finishSwatchUrl("matte-white")).toMatch(/\/finish-swatches\/matte-white\.svg$/)
  })
})
