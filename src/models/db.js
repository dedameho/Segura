const mysql = require('mysql2');

// Usar pool de conexiones y desactivar multiStatements por seguridad
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    multipleStatements: false
});

pool.getConnection((err, connection) => {
    if (err) {
        console.error('Error conectando a la base de datos:', err);
        return;
    }
    if (connection) connection.release();
    console.log('Pool de conexiones a MySQL listo');
});

module.exports = pool;