import { FlightLogModel } from "../models/flightLogModel.js";

export const FlightLogController = {
  async getAll(req, res) {
    try {
      const data = await FlightLogModel.getAll();
      res.json({ status: "success", data });
    } catch (error) {
      res.status(500).json({ status: "error", message: error.message });
    }
  },

  async getNextMissionCode(req, res) {
    try {
      const year = req.query.year || String(new Date().getFullYear());
      const mission_code = await FlightLogModel.getNextMissionCode(year);
      res.json({ status: "success", data: { mission_code } });
    } catch (error) {
      res.status(500).json({ status: "error", message: error.message });
    }
  },

  async getById(req, res) {
    try {
      const data = await FlightLogModel.getById(req.params.id);
      if (!data) {
        return res.status(404).json({ status: "error", message: "Log uji terbang tidak ditemukan" });
      }
      res.json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async create(req, res) {
    try {
      const data = await FlightLogModel.create(req.body);
      res.status(201).json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async update(req, res) {
    try {
      const data = await FlightLogModel.update(req.params.id, req.body);
      if (!data) {
        return res.status(404).json({ status: "error", message: "Log uji terbang tidak ditemukan" });
      }
      res.json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async remove(req, res) {
    try {
      const deleted = await FlightLogModel.remove(req.params.id);
      if (!deleted) {
        return res.status(404).json({ status: "error", message: "Log uji terbang tidak ditemukan" });
      }
      res.json({ status: "success", message: "Log uji terbang berhasil dihapus" });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },
};