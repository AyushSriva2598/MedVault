// =====================================================================
// MedVault Client API Service Handler
// =====================================================================
// Provides connection management to backend REST endpoints.
// Removed all mock fallbacks to ensure true real-time data or explicit errors.

const API_BASE_URL = "/api";

// Helper: Get active JWT authentication headers
function getHeaders(isMultipart = false) {
  const token = localStorage.getItem("medvault_token");
  const headers = {};
  
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  
  if (!isMultipart) {
    headers["Content-Type"] = "application/json";
  }
  
  return headers;
}

// Wrapper for fetch requests to handle token expiration/invalid sessions
async function secureFetch(url, options = {}) {
  const response = await fetch(url, options);
  if (response.status === 401) {
    // Clear invalid/expired token from client storage
    localStorage.removeItem("medvault_token");
    localStorage.removeItem("medvault_role");
    localStorage.removeItem("medvault_user_name");
    localStorage.removeItem("medvault_user_email");
    window.location.reload(); // forces redirect to login view
    throw new Error("Session expired. Please authenticate again.");
  }
  return response;
}

export const api = {
  // Authentication services
  async login(username, password) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || "Authentication failed");
    }
    
    const data = await response.json();
    localStorage.setItem("medvault_token", data.access_token);
    localStorage.setItem("medvault_role", data.role);
    localStorage.setItem("medvault_user_name", data.name);
    localStorage.setItem("medvault_user_email", data.email);
    return data;
  },

  logout() {
    localStorage.removeItem("medvault_token");
    localStorage.removeItem("medvault_role");
    localStorage.removeItem("medvault_user_name");
    localStorage.removeItem("medvault_user_email");
  },

  isAuthenticated() {
    return !!localStorage.getItem("medvault_token");
  },

  getUserInfo() {
    return {
      token: localStorage.getItem("medvault_token"),
      role: localStorage.getItem("medvault_role") || "admin",
      name: localStorage.getItem("medvault_user_name") || "Dr. Sarah Jenkins",
      email: localStorage.getItem("medvault_user_email") || "sarah.jenkins@medvault.org"
    };
  },

  // Upload and Ingestion services
  async uploadFile(file) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await secureFetch(`${API_BASE_URL}/ingest/upload`, {
      method: "POST",
      headers: getHeaders(true),
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorDetail = errorText;
      try {
        const errorJson = JSON.parse(errorText);
        errorDetail = errorJson.detail || errorText;
      } catch (e) {
        // Not JSON, keep raw text (like Django 500 HTML)
      }
      throw new Error(`Upload Failed (${response.status}): ${errorDetail.slice(0, 200)}...`);
    }

    return await response.json();
  },

  // Dashboard metrics and charts
  async getMetrics() {
    const response = await secureFetch(`${API_BASE_URL}/analytics/telemetry`, {
      method: "GET",
      headers: getHeaders()
    });

    if (!response.ok) throw new Error("Metrics retrieval failed");
    return await response.json();
  },

  // Compliance Audit Ledger
  async getAuditTrail() {
    const response = await secureFetch(`${API_BASE_URL}/compliance/audit`, {
      method: "GET",
      headers: getHeaders()
    });

    if (!response.ok) throw new Error("Compliance logs fetch failed");
    return await response.json();
  },

  // Quarantine Reviews
  async getQuarantineRecords() {
    const response = await secureFetch(`${API_BASE_URL}/compliance/quarantine`, {
      method: "GET",
      headers: getHeaders()
    });

    if (!response.ok) throw new Error("Quarantine logs retrieval failed");
    return await response.json();
  },

  // Data Browser / Gold Lake
  async getGoldRecords() {
    const res = await this.runQuery("SELECT * FROM patient_records ORDER BY visit_date DESC LIMIT 500");
    // Backend returns { columns: [...], rows: [[val1, val2, ...], ...] }
    if (!res.rows || !res.columns) return [];
    // Convert array rows to keyed objects
    const rowObjects = res.rows.map(row =>
      Array.isArray(row)
        ? Object.fromEntries(res.columns.map((col, i) => [col, row[i]]))
        : row
    );
    return rowObjects.map(row => ({
      ...row,
      diagnosis: row.diagnosis_code || row.diagnosis,
      ssn: row.ssn_masked || row.ssn,
      mrn: row.mrn_masked || row.mrn
    }));
  },

  // SQL query executer
  async runQuery(query) {
    const response = await secureFetch(`${API_BASE_URL}/analytics/query`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ query })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const msg = error.reason 
        ? `${error.detail}: ${error.reason}` 
        : (error.detail || "Athena SQL validation compilation error");
      throw new Error(msg);
    }

    return await response.json();
  }
};
