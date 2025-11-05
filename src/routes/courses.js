const express = require('express');
const router = express.Router();
const db = require('../models/db');

// Listar todos los cursos (vulnerable a SQL Injection)
router.get('/', (req, res) => {
    const sql = 'SELECT * FROM courses ORDER BY created_at DESC';
    
    db.query(sql, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.render('courses/index', { 
            courses: results
        });
    });
});

// Ruta vulnerable a SQL Injection
router.get('/search', (req, res) => {
    const { query } = req.query;
    const safeQuery = (typeof query === 'string') ? query.trim() : '';

    // Usar parámetros para evitar SQL Injection
    const sql = 'SELECT * FROM courses WHERE title LIKE ? OR description LIKE ?';
    const like = `%${safeQuery}%`;

    db.query(sql, [like, like], (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.render('courses/search', { 
            courses: results, 
            query: safeQuery
        });
    });
});

// Ruta para mostrar un curso específico (vulnerable a SQL Injection)
router.get('/:id', (req, res) => {
    const courseId = parseInt(req.params.id, 10);
    if (Number.isNaN(courseId)) {
        return res.status(400).send('ID de curso inválido');
    }

    const sql = 'SELECT * FROM courses WHERE id = ?';

    db.query(sql, [courseId], (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        if (results.length === 0) {
            return res.status(404).send('Curso no encontrado');
        }

        // Obtener comentarios (usando parámetros)
        const commentsSql = 'SELECT * FROM comments WHERE course_id = ?';
        db.query(commentsSql, [courseId], (err, comments) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.render('courses/detail', { 
                course: results[0], 
                comments: comments,
                userId: req.session.userId 
            });
        });
    });
});

// Ruta para agregar comentarios (vulnerable a XSS)
router.post('/:id/comments', (req, res) => {
    if (!req.session.userId) {
        return res.status(401).send('Debe iniciar sesión para comentar');
    }

    const { comment } = req.body;
    const courseId = parseInt(req.params.id, 10);
    const userId = req.session.userId;

    if (Number.isNaN(courseId)) {
        return res.status(400).send('ID de curso inválido');
    }

    // Usar parámetros para insertar el comentario
    const sql = 'INSERT INTO comments (course_id, user_id, content) VALUES (?, ?, ?)';
    db.query(sql, [courseId, userId, comment], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.redirect(`/courses/${courseId}`);
    });
});

module.exports = router;