require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const helmet = require('helmet');
const csurf = require('csurf');
const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: process.env.SESSION_SECRET || 'secreto-inseguro',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production'
    }
}));

// Helmet para cabeceras de seguridad
app.use(helmet());

// Protección CSRF — debe ir después de la sesión y body parsers
app.use(csurf());

// Exponer token CSRF a las vistas
app.use((req, res, next) => {
    res.locals.csrfToken = req.csrfToken();
    next();
});

// Configuración de EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

// Middleware para compartir datos del usuario con todas las vistas
app.use((req, res, next) => {
    res.locals.user = req.session.username;
    res.locals.userId = req.session.userId;
    next();
});

// Manejo de errores CSRF
app.use((err, req, res, next) => {
    if (err && err.code === 'EBADCSRFTOKEN') {
        // token inválido
        res.status(403).send('Acción no permitida (CSRF token inválido)');
    } else {
        next(err);
    }
});

// Mensaje de advertencia sobre la vulnerabilidad
app.use((req, res, next) => {
    res.locals.warning = "⚠️ ADVERTENCIA: Esta aplicación es intencionalmente vulnerable para propósitos educativos. NO usar en producción.";
    next();
});

// Rutas
app.use('/', require('./routes/index'));
app.use('/auth', require('./routes/auth'));
app.use('/courses', require('./routes/courses'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
});