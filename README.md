# Picture Mesh

Turn a folder of photos into a mosaic of a larger image. Picture Mesh runs entirely in your browser. Your photos stay on your device, and you can work offline.

## Run locally

[Download the ZIP](https://github.com/RamNathaniel/picture-mesh/archive/refs/heads/main.zip), extract it, and open **index.html** in a modern browser such as Chrome. Keep the extracted files together. No server, build step, or package installation is required.

If you prefer Git, clone the repository and open `picture-mesh/index.html`.

```sh
git clone https://github.com/RamNathaniel/picture-mesh.git
```

## Make a mosaic

1. **Choose a base image** or drag it into the workspace. This sets the composition and aspect ratio.
2. Under **Tile photos**, click **Choose folder**. You can also drop multiple image files onto the loaded base image. Try a collection with a range of light, dark, and colorful photos.
3. Adjust **Tile size** in base image pixels. Smaller squares preserve more detail in the overall picture. Larger squares make individual photos easier to recognize. The preview updates automatically.
4. Leave **Max uses per photo** on **Auto** for a first pass. Lower the number for more variety or raise it to favor closer colors. Click **Auto** to restore the recommendation.
5. Use **+** and **−** to inspect individual tiles, **Fit** to return to the full view, and **Original** to compare with the base. **Base image blend** starts at 0%. Raising it overlays the original without changing tile placement.
6. Choose an **Output size** and **PNG** or **JPEG**, then click **Download mosaic**. Custom sizes specify the longest edge, up to 8,192 pixels. Resizing the export preserves the grid.

Download your work before closing or refreshing the page. The editor clears the current session on reload.

## How color matching works

Picture Mesh takes a centered square crop of each tile photo and estimates its average RGB color from a 16 × 16 sample. It divides the base image into squares and samples each region, including partial squares at the right and bottom edges.

For each region, the matcher looks for the closest available color in a [k-d tree](match.js). It measures squared distance using the differences in red, green, and blue between the region and the photo.

```text
distance² = (0.8 × ΔR)² + ΔG² + (0.65 × ΔB)²
```

Green differences carry the most weight. Photos with identical average colors take turns. The matcher visits grid positions in a repeatable shuffled order so that scarce colors are less likely to run out in one part of the picture. Once a photo reaches its cap, the matcher uses the closest remaining alternative. Some photos may go unused.

## How repeat recommendations work

The cap counts **total placements per photo**, including the first use. A cap of 1 allows each photo to appear once.

- **Minimum** is the number of grid positions divided by the number of readable photos, rounded up. A grid with 1,000 positions and 80 photos needs at least 13 uses per photo. If your cap is too low, increase it, enlarge the tiles, or choose a folder with more photos.
- **Recommended** starts with an unlimited matching pass. For each color group, the app counts how many positions prefer it. A group of three photos with a cap of ten can satisfy up to 30 requests. The app finds the smallest feasible cap that can cover at least 90% of first choices across all groups.
- **Scarce colors** can push the recommendation higher. If a group still has unmet demand and its nearest alternative is more than 70 weighted RGB units away, or there is no alternative, the app raises the cap enough to cover that group's demand.

Auto recalculates when you change the base image, photo collection, or tile size. The 90% target estimates capacity. Actual matches depend on which photos remain available during placement. A feasible manual cap always takes precedence.

## Test the matcher

With Node.js installed, run `node --test match.test.js` from the repository directory. The tests cover color selection, duplicate colors, recommendations, repeat limits, and deterministic placement.

## License

Picture Mesh is source-available under the [Apache 2.0-NC License](LICENSE) (`LicenseRef-Apache-2.0-NC`). This [modified Apache-style license](https://github.com/try-works/apachenc) includes a No Claude exclusion. Section 10 withholds rights from Anthropic and other defined parties and explains the terms for independent users.
