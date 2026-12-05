import sharp from "sharp";

export type RasterImageSize = {
  width: number;
  height: number;
};

/**
 * Read intrinsic pixel dimensions of a raster image at an absolute path.
 * Failures always include the path in the error message.
 */
export async function readRasterImageSize(absolutePath: string): Promise<RasterImageSize> {
  try {
    const { width, height } = await sharp(absolutePath).metadata();
    if (
      typeof width !== "number" ||
      typeof height !== "number" ||
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width <= 0 ||
      height <= 0
    ) {
      throw new Error(`Unable to read raster image size for ${absolutePath}`);
    }
    return { width, height };
  } catch (error) {
    if (error instanceof Error && error.message.includes(absolutePath)) {
      throw error;
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to read raster image size for ${absolutePath}: ${detail}`, {
      cause: error,
    });
  }
}
