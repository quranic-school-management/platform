const { Pool, types } = require("pg");

// Return PostgreSQL DATE (OID 1082) as 'YYYY-MM-DD' strings without local timezone shift
types.setTypeParser(1082, (val) => val);

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = pool;