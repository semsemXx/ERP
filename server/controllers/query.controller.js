import { odoo } from '../services/odoo.service.js';
import { ODOO_CONFIG } from '../config/odoo.config.js';

export async function query(req, res) {
  try {
    console.log("\n========== GENERIC QUERY REQUEST ==========");
    console.log("📥 Query Parameters:", JSON.stringify(req.query, null, 2));
    
    const { 
      model, 
      domain,
      fields
    } = req.query;

    if (!model) {
      return res.status(400).json({
        success: false,
        error: "Missing required parameter: model"
      });
    }

    // Authenticate
    const auth = await odoo.authenticate(
      ODOO_CONFIG.db, 
      ODOO_CONFIG.username, 
      ODOO_CONFIG.password
    );

    // Parse domain
    let parsedDomain = [];
    if (domain) {
      try {
        parsedDomain = JSON.parse(domain);
      } catch (e) {
        console.error("❌ Domain parse error:", e.message);
        return res.status(400).json({
          success: false,
          error: "Invalid domain format. Must be valid JSON array."
        });
      }
    }

    // Parse fields
    let parsedFields = [];
    if (fields) {
      try {
        parsedFields = JSON.parse(fields);
      } catch (e) {
        console.error("❌ Fields parse error:", e.message);
        return res.status(400).json({
          success: false,
          error: "Invalid fields format. Must be valid JSON array."
        });
      }
    }

    console.log("✅ Parsed domain:", JSON.stringify(parsedDomain, null, 2));
    console.log("✅ Parsed fields:", JSON.stringify(parsedFields, null, 2));

    // Build query options
    const queryOptions = {};
    if (parsedFields && parsedFields.length > 0) {
      queryOptions.fields = parsedFields;
    }

    // Execute query - THIS IS THE CORRECT FORMAT
    const records = await odoo.execute(
      ODOO_CONFIG.db,
      auth,
      ODOO_CONFIG.password,
      model,
      'search_read',
      [parsedDomain],  // Domain goes in array here
      queryOptions     // Fields go in options
    );

    console.log(`✅ Query successful. Found ${records.length} records`);

    return res.json({
      success: true,
      records: records,  // Use "records" for enrichment compatibility
      count: records.length
    });

  } catch (error) {
    console.error("❌ Error processing query:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
      details: error.message,
      records: []
    });
  }
}