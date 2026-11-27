import express from "express";
import { ComponentController } from "../controllers/componentController.js";

const router = express.Router();

router.get("/", ComponentController.getAll);
router.get("/next-sku", ComponentController.getNextSku);
router.get("/:id/image", ComponentController.getImage);
router.get("/:id", ComponentController.getById);
router.post("/", ComponentController.create);
router.put("/:id", ComponentController.update);
router.delete("/:id", ComponentController.remove);

export default router;