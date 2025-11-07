import axios from 'axios';
import { ODOO_CONFIG } from '../config/odoo.config.js';

class OdooConnector {
  constructor() {
    this.client = axios.create({
      baseURL: ODOO_CONFIG.url,
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async call(service, method, args = []) {
    const payload = {
      jsonrpc: "2.0",
      method: "call",
      params: { service, method, args },
      id: Math.floor(Math.random() * 1000000)
    };

    try {
      console.log(`📞 Odoo RPC: ${service}.${method}`);
      const response = await this.client.post('/jsonrpc', payload);
      const data = response.data;
      
      if (!data) throw new Error('Empty response from Odoo');
      
      if (data.error) {
        const msg = data.error.data?.message || data.error.message || JSON.stringify(data.error);
        console.error(`❌ Odoo Error: ${msg}`);
        throw new Error(msg);
      }
      
      console.log(`✅ Odoo RPC Success`);
      return data.result;
    } catch (error) {
      const errorMsg = error.response?.data?.error?.data?.message || error.message || 'Unknown error';
      console.error(`❌ RPC Error: ${errorMsg}`);
      throw new Error(errorMsg);
    }
  }

  async authenticate(db, username, password) {
    console.log(`🔑 Authenticating: ${username} @ ${db}`);
    const uid = await this.call('common', 'authenticate', [db, username, password, {}]);
    if (!uid) throw new Error('Invalid credentials');
    console.log(`✅ Authenticated: UID ${uid}`);
    return uid;
  }

  async execute(db, uid, password, model, method, args = [], kwargs = {}) {
    return this.call('object', 'execute_kw', [db, uid, password, model, method, args, kwargs]);
  }
}

export const odoo = new OdooConnector();

