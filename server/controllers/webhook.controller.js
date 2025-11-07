import { odoo } from '../services/odoo.service.js';
import { ODOO_CONFIG } from '../config/odoo.config.js';

export async function n8nWhatsapp(req, res) {
  try {
    const { model, domain, fields } = req.body;

    console.log('\n========== N8N DYNAMIC QUERY WEBHOOK ==========');
    console.log('📋 Model:', model);
    console.log('🔍 Domain:', domain);
    console.log('📝 Fields:', fields);
    console.log('=============================================\n');

    // Validate required parameters
    if (!model) {
      return res.status(400).json({
        success: false,
        error: 'Model parameter is required'
      });
    }

    // Authenticate with Odoo
    const auth = await odoo.authenticate(
      ODOO_CONFIG.db,
      ODOO_CONFIG.username,
      ODOO_CONFIG.password
    );

    // Parse domain - handle multiple formats
    let parsedDomain = [];
    if (domain) {
      try {
        if (typeof domain === 'string') {
          // Try parsing as JSON first
          try {
            parsedDomain = JSON.parse(domain);
          } catch {
            // If not JSON, treat as comma-separated and convert to Odoo domain format
            // Example: "scheduled_date,in,2025-11-01,2025-11-02,state,=,done"
            // This is a simplified parser - you may need to adjust based on your exact format
            console.log('⚠️ Domain is comma-separated string, attempting to parse...');
            
            // Split by comma
            const parts = domain.split(',');
            
            // Group into domain conditions (field, operator, value)
            parsedDomain = [];
            for (let i = 0; i < parts.length; i += 3) {
              if (i + 2 < parts.length) {
                const field = parts[i].trim();
                const operator = parts[i + 1].trim();
                let value = parts[i + 2].trim();
                
                // Handle 'in' operator which needs array values
                if (operator === 'in') {
                  const values = [];
                  values.push(value);
                  // Collect next values until we hit a new field
                  let j = i + 3;
                  while (j < parts.length && !parts[j + 1]?.match(/^(=|!=|>|<|>=|<=|like|ilike|in|not in)$/)) {
                    values.push(parts[j].trim());
                    j++;
                  }
                  parsedDomain.push([field, operator, values]);
                  i = j - 3; // Adjust loop counter
                } else {
                  parsedDomain.push([field, operator, value]);
                }
              }
            }
          }
        } else if (Array.isArray(domain)) {
          parsedDomain = domain;
        }
      } catch (error) {
        console.error('Domain parsing error:', error);
        return res.status(400).json({
          success: false,
          error: 'Invalid domain format. Must be valid JSON array like [["field","=","value"]]'
        });
      }
    }

    // Parse fields - handle multiple formats
    let parsedFields = [];
    if (fields) {
      try {
        if (typeof fields === 'string') {
          // Try parsing as JSON first
          try {
            parsedFields = JSON.parse(fields);
          } catch {
            // If not JSON, split by comma
            parsedFields = fields.split(',').map(f => f.trim()).filter(f => f);
          }
        } else if (Array.isArray(fields)) {
          parsedFields = fields;
        }
      } catch (error) {
        return res.status(400).json({
          success: false,
          error: 'Invalid fields format. Must be valid JSON array like ["field1","field2"]'
        });
      }
    }

    // Build query options
    const queryOptions = {};
    if (parsedFields && parsedFields.length > 0) {
      queryOptions.fields = parsedFields;
    }

    console.log('🚀 Executing query:');
    console.log('   Parsed Domain:', JSON.stringify(parsedDomain));
    console.log('   Parsed Fields:', JSON.stringify(parsedFields));
    console.log('   Options:', queryOptions);

    // Execute the dynamic query
    const results = await odoo.execute(
      ODOO_CONFIG.db,
      auth,
      ODOO_CONFIG.password,
      model,
      'search_read',
      [parsedDomain],
      queryOptions
    );

    console.log(`✅ Query successful. Found ${results.length} records`);

    res.json({
      success: true,
      model: model,
      count: results.length,
      data: results
    });

  } catch (error) {
    console.error('❌ Query error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
}