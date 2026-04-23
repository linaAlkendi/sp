const express = require("express");
const router = express.Router();
const { exec } = require("child_process");
const path = require("path");

// TODO: Replace shell execution with a long-lived worker or HTTP client so
// prediction requests can be queued and timed out cleanly.
router.get("/predict", (req, res) => {
  const scriptPath = path.join(__dirname, "../ai-model/analyze_incidents.py");

  exec(`python3 "${scriptPath}"`, (error, stdout, stderr) => {
    if (error) {
      console.error("Error:", error.message);
      return res.status(500).json({ error: "Error running prediction script." });
    }

    try {
      const output = JSON.parse(stdout); // نتوقع البايثون يرجّع JSON
      res.json(output);
    } catch (err) {
      console.error("Parsing error:", err.message);
      res.status(500).json({ error: "Invalid output from Python script." });
    }
  });
});

router.get("/history", (req, res) => {
  // TODO: Persist model runs and return recent prediction batches for the UI.
  res.status(501).json({
    message: "Prediction history is not implemented yet."
  });
});

module.exports = router;
