import express from "express";
import { FlightLogController } from "../controllers/flightLogController.js";

const router = express.Router();

router.get("/", FlightLogController.getAll);
router.get("/next-mission-code", FlightLogController.getNextMissionCode);
router.get("/:id", FlightLogController.getById);
router.post("/", FlightLogController.create);
router.put("/:id", FlightLogController.update);
router.delete("/:id", FlightLogController.remove);

export default router;