import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import componentRoutes from "./src/routes/componentRoutes.js";
import flightLogRoutes from "./src/routes/flightLogRoutes.js";
import airframeRoutes from "./src/routes/airframeRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/", (req, res) => {
  res.json({
    service: "KoCop RESTful API",
    version: "1.0.0",
    endpoints: ["/api/components", "/api/airframes", "/api/flight-logs"],
  });
});

app.get("/api", (req, res) => {
  res.json({
    status: "ok",
    service: "KoCop RESTful API",
    endpoints: ["/api/components", "/api/airframes", "/api/flight-logs"],
  });
});

app.use("/api/components", componentRoutes);
app.use("/api/airframes", airframeRoutes);
app.use("/api/flight-logs", flightLogRoutes);

if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`Server KoCop berjalan di http://localhost:${PORT}`);
  });
}

export default app;