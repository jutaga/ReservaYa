import multer from "multer";


const EXTENSIONES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

const limits = { fileSize: 2 * 1024 * 1024 };

const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXTENSIONES[file.mimetype]),
});

const fileFilter = (req, file, cb) => {
  if (EXTENSIONES[file.mimetype]) {
    cb(null, true);
  } else {
    const error = new Error("Solo se permiten imágenes JPG, PNG o WEBP");
    error.status = 400;
    cb(error);
  }
};

export const subirImagen = multer({ storage, fileFilter, limits });
