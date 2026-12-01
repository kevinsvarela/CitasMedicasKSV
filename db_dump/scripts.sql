-- Tablas del Sistema
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS citas_medicas;
USE citas_medicas;

CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    rol_id INT NOT NULL,
    activo BOOLEAN DEFAULT 1,
    tkRef VARCHAR(255),
    FOREIGN KEY (rol_id) REFERENCES roles(id)
);

CREATE TABLE pacientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    cedula VARCHAR(20) NOT NULL UNIQUE,
    nombre_completo VARCHAR(150) NOT NULL,
    fecha_nacimiento DATE NOT NULL,    
    telefono VARCHAR(20),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE especialidades (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL
);

CREATE TABLE medicos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL, -- Vinculado para login
    especialidad_id INT NOT NULL,
    nombre_completo VARCHAR(150) NOT NULL,
    licencia VARCHAR(50) NOT NULL UNIQUE,
    telefono VARCHAR(20),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (especialidad_id) REFERENCES especialidades(id) 
);

CREATE TABLE administradores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT, -- Vinculado para login
    nombre_completo VARCHAR(150) NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE citas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    medico_id INT NOT NULL,
    fecha_hora DATETIME NOT NULL,
    estado ENUM('Programada', 'Completada', 'Cancelada') DEFAULT 'Programada',
    motivo TEXT,
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id),
    FOREIGN KEY (medico_id) REFERENCES medicos(id)
);

-- Procedimiento Almacenado: Agendar Cita con validación
DELIMITER //
CREATE PROCEDURE sp_crear_cita(
    IN p_paciente_id INT,
    IN p_medico_id INT,
    IN p_fecha_hora DATETIME,
    IN p_motivo TEXT,
    OUT p_resultado VARCHAR(100)
)
BEGIN
    DECLARE v_existe INT;

    -- Verificar que el médico no tenga otra cita en esa hora exacta
    SELECT COUNT(*) INTO v_existe 
    FROM citas 
    WHERE medico_id = p_medico_id 
      AND fecha_hora = p_fecha_hora 
      AND estado = 'Programada';

    IF v_existe > 0 THEN
        SET p_resultado = 'Error: El médico ya tiene una cita en ese horario.';
    ELSE
        INSERT INTO citas (paciente_id, medico_id, fecha_hora, motivo)
        VALUES (p_paciente_id, p_medico_id, p_fecha_hora, p_motivo);
        SET p_resultado = 'Cita agendada exitosamente.';
    END IF;
END //

-- SP para obtener citas de un paciente
CREATE PROCEDURE sp_obtener_citas_paciente(
    IN p_paciente_id INT
)
BEGIN
    SELECT c.id, c.fecha_hora, c.estado, c.motivo, m.nombre_completo AS medico, e.nombre AS especialidad
    FROM citas c
    INNER JOIN medicos m ON c.medico_id = m.id
    INNER JOIN especialidades e ON m.especialidad_id = e.id
    WHERE c.paciente_id = p_paciente_id
    ORDER BY c.fecha_hora DESC;
END //

-- SP para obtener citas asignadas a un médico
CREATE PROCEDURE sp_obtener_citas_medico(
    IN m_medico_id INT
)
BEGIN   
    SELECT c.id, c.fecha_hora, c.estado, c.motivo, p.nombre_completo AS paciente
    FROM citas c
    INNER JOIN pacientes p ON c.paciente_id = p.id
    WHERE c.medico_id = m_medico_id
    ORDER BY c.fecha_hora DESC;
END //

DELIMITER ;

INSERT INTO roles(nombre) VALUES ('Admin');
INSERT INTO roles(nombre) VALUES ('Médico');
INSERT INTO roles(nombre) VALUES ('Paciente');


INSERT INTO especialidades(nombre) VALUES 
('Dermatología'),
('Medicina General'),
('Cardiología'),
('Pediatría');

-- Datos de prueba (contraseñas sin hash, también documentadas en SUPUESTOS.md):
--   admin001    / Admin#2026    (Admin)
--   medico001   / Medico#2026   (Médico)
--   medico002   / Medico#2026   (Médico)
--   paciente001 / Paciente#2026 (Paciente)
--   paciente002 / Paciente#2026 (Paciente)

INSERT INTO usuarios(username, password, rol_id, activo) VALUES
('admin001', '$2y$10$i90maZhl5gs0rBPPZnUSy.ruofMFwwKJfr8JrbsD/tplGnLyr58IW', 1, 1),
('medico001', '$2y$10$K7nfYG2B3c9MKJKQmNqGCuSwypFK.oZIr.gj4jkHFlnlcF6EJYGL.', 2, 1),
('medico002', '$2y$10$K7nfYG2B3c9MKJKQmNqGCuSwypFK.oZIr.gj4jkHFlnlcF6EJYGL.', 2, 1),
('paciente001', '$2y$10$BbkVXBN631fiAi/.N5pUQ.Iri29/YF3MpolBUO6cj4k04pkSrVLr6', 3, 1),
('paciente002', '$2y$10$BbkVXBN631fiAi/.N5pUQ.Iri29/YF3MpolBUO6cj4k04pkSrVLr6', 3, 1);

INSERT INTO administradores(usuario_id, nombre_completo) VALUES
(1, 'Administrador General');

INSERT INTO medicos(usuario_id, especialidad_id, nombre_completo, licencia, telefono) VALUES
(2, 2, 'Ana Lucía Mora Castro', 'MED-10001', '8888-1111'),
(3, 3, 'Carlos Andrés Rojas Solís', 'MED-10002', '8888-2222');

INSERT INTO pacientes(usuario_id, cedula, nombre_completo, fecha_nacimiento, telefono) VALUES
(4, '701230456', 'María Fernanda Brenes Vargas', '1990-05-14', '8777-1234'),
(5, '702340567', 'José Pablo Campos Arias', '1985-11-02', '8777-5678');

-- Citas con fechas relativas al día en que se carga el script
INSERT INTO citas(paciente_id, medico_id, fecha_hora, estado, motivo) VALUES
(1, 1, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '09:00:00'), 'Programada', 'Control general'),
(2, 2, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '10:00:00'), 'Programada', 'Revisión de presión arterial'),
(2, 1, TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '11:00:00'), 'Programada', 'Dolor de cabeza frecuente'),
(1, 1, TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 10 DAY), '09:30:00'), 'Completada', 'Chequeo anual'),
(2, 2, TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 5 DAY), '14:00:00'), 'Cancelada', 'Electrocardiograma'),
(1, 2, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '15:00:00'), 'Cancelada', NULL);
