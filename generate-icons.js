
const sharp = require("sharp");
const path = require("path");

const publicFolder = path.join(__dirname, "public");

async function generateIcons() {
  try {
    await sharp(
      path.join(publicFolder, "hesham_ai_desktop_icon.png")
    )
      .resize(192, 192, {
        fit: "contain",
        background: "#09090b"
      })
      .png()
      .toFile(path.join(publicFolder, "icon-192.png"));

    await sharp(
      path.join(publicFolder, "hesham_ai_desktop_icon.png")
    )
      .resize(512, 512, {
        fit: "contain",
        background: "#09090b"
      })
      .png()
      .toFile(path.join(publicFolder, "icon-512.png"));

    console.log("Icons generated successfully!");
  } catch (error) {
    console.error("Error generating icons:", error);
  }
}

generateIcons();
