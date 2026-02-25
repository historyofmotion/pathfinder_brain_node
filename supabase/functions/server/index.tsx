import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-091c8fd9/health", (c) => {
  return c.json({ status: "ok" });
});

// Get all brain sheets (no auth required)
app.get("/make-server-091c8fd9/sheets", async (c) => {
  try {
    // Get all sheets without user-specific prefix
    const sheets = await kv.getByPrefix(`sheet:`);
    return c.json({ sheets: sheets || [] });
  } catch (error) {
    console.error("Error fetching brain sheets:", error);
    return c.json({ error: "Failed to fetch sheets", details: String(error) }, 500);
  }
});

// Get a specific brain sheet (no auth required)
app.get("/make-server-091c8fd9/sheets/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const sheet = await kv.get(`sheet:${id}`);
    
    if (!sheet) {
      return c.json({ error: "Sheet not found" }, 404);
    }
    
    return c.json({ sheet });
  } catch (error) {
    console.error("Error fetching brain sheet:", error);
    return c.json({ error: "Failed to fetch sheet", details: String(error) }, 500);
  }
});

// Create or update a brain sheet (no auth required)
app.post("/make-server-091c8fd9/sheets", async (c) => {
  try {
    const sheet = await c.req.json();
    
    if (!sheet.id) {
      return c.json({ error: "Sheet ID is required" }, 400);
    }
    
    // Store with simple key (no user prefix)
    await kv.set(`sheet:${sheet.id}`, sheet);
    return c.json({ success: true, sheet });
  } catch (error) {
    console.error("Error saving brain sheet:", error);
    return c.json({ error: "Failed to save sheet", details: String(error) }, 500);
  }
});

// Delete a brain sheet (no auth required)
app.delete("/make-server-091c8fd9/sheets/:id", async (c) => {
  try {
    const id = c.req.param("id");
    
    // Get the sheet to find all associated images
    const sheet = await kv.get(`sheet:${id}`);
    if (sheet && sheet.nodes) {
      // Delete all images associated with nodes in this sheet
      for (const node of sheet.nodes) {
        if (node.imageId) {
          await kv.del(`image:${node.imageId}`);
        }
      }
    }
    
    await kv.del(`sheet:${id}`);
    return c.json({ success: true });
  } catch (error) {
    console.error("Error deleting brain sheet:", error);
    return c.json({ error: "Failed to delete sheet", details: String(error) }, 500);
  }
});

// Save an image (no auth required)
app.post("/make-server-091c8fd9/images", async (c) => {
  try {
    const { imageId, imageData } = await c.req.json();
    
    if (!imageId || !imageData) {
      return c.json({ error: "imageId and imageData are required" }, 400);
    }
    
    // Store image data without user-specific prefix
    await kv.set(`image:${imageId}`, imageData);
    return c.json({ success: true, imageId });
  } catch (error) {
    console.error("Error saving image:", error);
    return c.json({ error: "Failed to save image", details: String(error) }, 500);
  }
});

// Get an image (no auth required)
app.get("/make-server-091c8fd9/images/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const imageData = await kv.get(`image:${id}`);
    
    if (!imageData) {
      return c.json({ error: "Image not found" }, 404);
    }
    
    return c.json({ imageData });
  } catch (error) {
    console.error("Error fetching image:", error);
    return c.json({ error: "Failed to fetch image", details: String(error) }, 500);
  }
});

// Delete an image (no auth required)
app.delete("/make-server-091c8fd9/images/:id", async (c) => {
  try {
    const id = c.req.param("id");
    await kv.del(`image:${id}`);
    return c.json({ success: true });
  } catch (error) {
    console.error("Error deleting image:", error);
    return c.json({ error: "Failed to delete image", details: String(error) }, 500);
  }
});

Deno.serve(app.fetch);