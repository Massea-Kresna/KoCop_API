import { AirframeModel } from "../models/airframeModel.js";

export const AirframeController = {
  async getAll(req, res) {
    try {
      const data = await AirframeModel.getAll();
      res.json({ status: "success", data });
    } catch (error) {
      res.status(500).json({ status: "error", message: error.message });
    }
  },

  async getById(req, res) {
    try {
      const data = await AirframeModel.getById(req.params.id);
      if (!data) {
        return res.status(404).json({ status: "error", message: "Airframe tidak ditemukan" });
      }
      res.json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async create(req, res) {
    try {
      const data = await AirframeModel.create(req.body);
      res.status(201).json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async update(req, res) {
    try {
      const data = await AirframeModel.update(req.params.id, req.body);
      if (!data) {
        return res.status(404).json({ status: "error", message: "Airframe tidak ditemukan" });
      }
      res.json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async remove(req, res) {
    try {
      const deleted = await AirframeModel.remove(req.params.id);
      if (!deleted) {
        return res.status(404).json({ status: "error", message: "Airframe tidak ditemukan" });
      }
      res.json({ status: "success", message: "Airframe berhasil dihapus & stok komponen dikembalikan" });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },
};
