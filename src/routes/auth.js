const express = require('express');
const router = express.Router();
const db = require('../models/db');
const bcrypt = require('bcryptjs');

// Ruta de registro (vulnerable a SQL Injection)
router.post('/register', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).render('auth/register', { error: 'Usuario y contraseña son requeridos' });
    }

    // Hashear la contraseña antes de guardar
    bcrypt.hash(password, 10, (err, hashed) => {
        if (err) return res.status(500).json({ error: err.message });

        const sql = 'INSERT INTO users (username, password) VALUES (?, ?)';
        db.query(sql, [username, hashed], (err, result) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.redirect('/auth/login');
        });
    });
});

// Ruta de login
router.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).render('auth/login', { error: 'Usuario y contraseña son requeridos' });
    }

    // Buscar usuario por nombre de usuario
    const sql = 'SELECT * FROM users WHERE username = ? LIMIT 1';
    db.query(sql, [username], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });

        if (results.length === 0) {
            return res.render('auth/login', { error: 'Usuario o contraseña incorrectos' });
        }

        const user = results[0];
        bcrypt.compare(password, user.password, (err, match) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!match) {
                return res.render('auth/login', { error: 'Usuario o contraseña incorrectos' });
            }

            req.session.userId = user.id;
            req.session.username = user.username;
            res.redirect('/courses');
        });
    });
});

// Ruta para mostrar formulario de login
router.get('/login', (req, res) => {
    res.render('auth/login');
});

// Ruta para mostrar formulario de registro
router.get('/register', (req, res) => {
    res.render('auth/register');
});

// Ruta de logout
router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// Middleware para verificar si el usuario está autenticado
const isAuthenticated = (req, res, next) => {
    if (!req.session.userId) {
        return res.redirect('/auth/login');
    }
    next();
};

// Ruta del dashboard (vulnerable a SQL Injection)
// Dashboard del usuario
router.get('/dashboard', isAuthenticated, (req, res) => {
    const userId = req.session.userId;

    // Usar parámetros en las consultas
    const recentCoursesQuery = `
        SELECT DISTINCT c.* 
        FROM courses c 
        JOIN comments cm ON c.id = cm.course_id 
        WHERE cm.user_id = ? 
        ORDER BY cm.created_at DESC 
        LIMIT 5
    `;

    const recentCommentsQuery = `
        SELECT cm.*, c.title as course_title 
        FROM comments cm 
        JOIN courses c ON cm.course_id = c.id 
        WHERE cm.user_id = ? 
        ORDER BY cm.created_at DESC 
        LIMIT 5
    `;

    db.query(recentCoursesQuery, [userId], (err, recentCourses) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        db.query(recentCommentsQuery, [userId], (err, recentComments) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }

            res.render('auth/dashboard', {
                recentCourses: recentCourses,
                recentComments: recentComments
            });
        });
    });
});

// Mis cursos
router.get('/my-courses', isAuthenticated, (req, res) => {
    const userId = req.session.userId;

    const sql = `
        SELECT DISTINCT c.* 
        FROM courses c 
        LEFT JOIN comments cm ON c.id = cm.course_id 
        WHERE cm.user_id = ? 
        ORDER BY c.title
    `;
    
    db.query(sql, [userId], (err, courses) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.render('auth/my-courses', { courses });
    });
});

// Perfil de usuario
router.get('/profile', isAuthenticated, (req, res) => {
    const userId = req.session.userId;

    const sql = 'SELECT * FROM users WHERE id = ?';

    db.query(sql, [userId], (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        
        const userProfile = results[0] || {};
        res.render('auth/profile', {
            user: req.session.username || '',
            userEmail: userProfile.email || '',
            userBio: userProfile.bio || ''
        });
    });
});

// Configuración
router.get('/settings', isAuthenticated, (req, res) => {
    res.render('auth/settings');
});

// Actualizar perfil (vulnerable a SQL Injection)
router.post('/profile', isAuthenticated, (req, res) => {
    const { email, bio } = req.body;
    const userId = req.session.userId;

    const sql = 'UPDATE users SET email = ?, bio = ? WHERE id = ?';
    db.query(sql, [email, bio, userId], (err) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.redirect('/auth/profile');
    });
});

// Cambiar contraseña (vulnerable a SQL Injection)
router.post('/settings/password', isAuthenticated, (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.session.userId;

    if (!currentPassword || !newPassword) {
        return res.status(400).redirect('/auth/settings');
    }

    // Obtener hash actual y comparar
    const selectSql = 'SELECT password FROM users WHERE id = ? LIMIT 1';
    db.query(selectSql, [userId], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length === 0) return res.status(404).send('Usuario no encontrado');

        const currentHash = results[0].password;
        bcrypt.compare(currentPassword, currentHash, (err, match) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!match) return res.status(400).send('Contraseña actual incorrecta');

            // Hashear la nueva contraseña y actualizar
            bcrypt.hash(newPassword, 10, (err, newHash) => {
                if (err) return res.status(500).json({ error: err.message });

                const updateSql = 'UPDATE users SET password = ? WHERE id = ?';
                db.query(updateSql, [newHash, userId], (err) => {
                    if (err) return res.status(500).json({ error: err.message });
                    res.redirect('/auth/settings');
                });
            });
        });
    });
});

module.exports = router;