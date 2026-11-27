import express from "express";
import { AirframeController } from "../controllers/airframeController.js";

const router = express.Router();

router.get("/", AirframeController.getAll);
router.get("/:id", AirframeController.getById);
router.post("/", AirframeController.create);
router.put("/:id", AirframeController.update);
router.delete("/:id", AirframeController.remove);

export default router;
