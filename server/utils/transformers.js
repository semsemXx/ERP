export function transformOdooData(records, computeExpression = null) {
  if (!records || !Array.isArray(records)) {
    return {
      records: [],
      computed: null,
      count: 0
    };
  }

  // Transform each record
  const transformedRecords = records.map(record => {
    const transformed = {};
    
    for (const [key, value] of Object.entries(record)) {
      // Handle many2one fields [id, name]
      if (Array.isArray(value) && value.length === 2 && typeof value[0] === 'number') {
        transformed[key] = {
          id: value[0],
          name: value[1]
        };
      }
      // Handle many2many fields [id1, id2, ...]
      else if (Array.isArray(value) && value.every(v => typeof v === 'number')) {
        transformed[key] = value;
      }
      // Handle regular fields
      else {
        transformed[key] = value;
      }
    }
    
    return transformed;
  });

  // Calculate computed value if expression provided
  let computedValue = null;
  if (computeExpression) {
    computedValue = calculateCompute(transformedRecords, computeExpression);
  }

  return {
    records: transformedRecords,
    computed: computedValue,
    count: transformedRecords.length
  };
}

function calculateCompute(records, expression) {
  try {
    // Handle SUM expressions
    if (expression.startsWith('SUM(')) {
      const fieldExpression = expression.match(/SUM\((.*)\)/)[1];
      let sum = 0;
      records.forEach(record => {
        const value = evaluateExpression(record, fieldExpression);
        sum += value || 0;
      });
      return sum;
    }
    
    // Handle AVG expressions
    if (expression.startsWith('AVG(')) {
      const fieldExpression = expression.match(/AVG\((.*)\)/)[1];
      let sum = 0;
      records.forEach(record => {
        const value = evaluateExpression(record, fieldExpression);
        sum += value || 0;
      });
      return records.length > 0 ? sum / records.length : 0;
    }
    
    // Handle COUNT
    if (expression === 'COUNT()' || expression === 'COUNT') {
      return records.length;
    }
    
    return null;
  } catch (error) {
    console.error('Error calculating compute:', error);
    return null;
  }
}

function evaluateExpression(record, expression) {
  try {
    let evaluable = expression;
    
    for (const [key, value] of Object.entries(record)) {
      const fieldValue = typeof value === 'object' && value !== null && 'id' in value 
        ? value.id 
        : (value || 0);
      
      evaluable = evaluable.replace(new RegExp(`\\b${key}\\b`, 'g'), fieldValue);
    }
    
    return Function(`"use strict"; return (${evaluable})`)();
  } catch (error) {
    return 0;
  }
}

