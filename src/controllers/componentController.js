import { ComponentModel } from "../models/componentModel.js";

export const ComponentController = {
  async getAll(req, res) {
    try {
      const data = await ComponentModel.getAll(req.query.category);
      res.json({ status: "success", data });
    } catch (error) {
      res.status(500).json({ status: "error", message: error.message });
    }
  },

  async getNextSku(req, res) {
    try {
      const category = req.query.category || "";
      const name = req.query.name || "";
      const sku = await ComponentModel.getNextSku(category, name);
      res.json({ status: "success", data: { sku } });
    } catch (error) {
      res.status(500).json({ status: "error", message: error.message });
    }
  },

  async getById(req, res) {
    try {
      const data = await ComponentModel.getById(req.params.id);
      if (!data) {
        return res.status(404).json({ status: "error", message: "Komponen tidak ditemukan" });
      }
      res.json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async create(req, res) {
    try {
      const data = await ComponentModel.create(req.body);
      res.status(201).json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async update(req, res) {
    try {
      const data = await ComponentModel.update(req.params.id, req.body);
      if (!data) {
        return res.status(404).json({ status: "error", message: "Komponen tidak ditemukan" });
      }
      res.json({ status: "success", data });
    } catch (error) {
      res.status(400).json({ status: "error", message: error.message });
    }
  },

  async remove(req, res) {
    try {
      const deleted = await ComponentModel.remove(req.params.id);
      if (!deleted) {
        return res.status(404).json({ status: "error", message: "Komponen tidak ditemukan" });
      }
      res.json({ status: "success", message: "Komponen berhasil dihapus" });
    } catch (error) {
      res.status(error.status || 400).json({
        status: "error",
        message: error.message,
        ...(error.airframes ? { airframes: error.airframes } : {}),
      });
    }
  },
};