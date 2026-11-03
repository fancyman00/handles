import { thumbnailsByFinish } from "../variant-thumbnails"

describe("variant thumbnails from tagged product photos", () => {
  const base = "https://admin.example/static/uploads"
  const images = [
    { url: `${base}/cover-black.jpg`, rank: 0 },
    { url: `${base}/brushed-1.jpg?v=2`, rank: 1 },
    { url: `${base}/brushed-2.jpg`, rank: 2 },
    { url: `${base}/gold.jpg`, rank: 3 },
  ]
  const tags = JSON.stringify({
    "cover-black.jpg": "black",
    "brushed-1.jpg": "brushed-silver",
    "brushed-2.jpg": "brushed-silver",
    "gold.jpg": "gold",
  })

  it("takes each finish's first photo by image order, ignoring query strings", () => {
    const map = thumbnailsByFinish(images, tags)
    expect(map.get("brushed-silver")).toBe(`${base}/brushed-1.jpg?v=2`)
    expect(map.get("black")).toBe(`${base}/cover-black.jpg`)
    expect(map.get("gold")).toBe(`${base}/gold.jpg`)
  })

  it("gives nothing for an untagged finish or broken metadata", () => {
    expect(thumbnailsByFinish(images, tags).has("bronze")).toBe(false)
    expect(thumbnailsByFinish(images, "{not json").size).toBe(0)
  })
})
