# Supuestos

## Datos de prueba (sección 5.4)

### Usuarios de prueba

El script de la base de datos crea estos usuarios para probar cada rol. Las contraseñas se guardan cifradas, igual que las de los usuarios que se crean desde la aplicación.

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| admin001 | Admin#2026 | Admin |
| medico001 | Medico#2026 | Médico |
| medico002 | Medico#2026 | Médico |
| paciente001 | Paciente#2026 | Paciente |
| paciente002 | Paciente#2026 | Paciente |

### Script SQL y datos de prueba

El script de la base se renombró a scripts.sql, como pide el enunciado. Además de los usuarios trae un administrativo, dos médicos, dos pacientes y seis citas en distintos estados (programadas, completadas y canceladas). Las fechas de las citas dependen del día en que se carga la base, así siempre hay citas pasadas y futuras para probar. Para volver a cargar los datos hay que borrar la carpeta mysql antes de levantar Docker.

## RF-01. Gestión de citas

### Zona horaria (RN-01 y RN-05)

Los servidores trabajan con la hora UTC, pero las citas se manejan con la hora de Costa Rica. Esa es la hora que se usa para saber si una cita ya pasó, si ya se puede marcar como atendida y si todavía se puede cancelar.

### Reprogramación con la fecha original (RN-01)

La regla de no agendar en el pasado solo se revisa cuando se cambia la fecha. Si se modifica otra cosa, como el motivo o el médico, la cita se guarda aunque su fecha ya haya pasado.

### Choque de horario del médico y del paciente (RN-02 y RN-03)

Antes de crear o modificar una cita, la capa de negocio consulta las citas del médico y del paciente y revisa que ninguno tenga otra cita programada a esa misma hora. La capa de datos lo vuelve a revisar: para el médico ya lo hacía el procedimiento almacenado, y para el paciente se agregó la misma revisión sin cambiar el procedimiento. Si hay choque, el sistema avisa con un error de conflicto (409).

### Ruta de mis citas (sección 5.1)

El enunciado propone la ruta /api/citas/mis-citas, pero se le agregó la paginación al final (/mis-citas/{offset}/{limit}). Así el médico y el paciente ven sus citas en la misma tabla que el administrador, con paginador y filtros. El sistema sabe de quién son las citas por el usuario que inició sesión.

### Botón para marcar una cita como atendida (RN-05 y CA-3)

Como una cita no se puede marcar como atendida antes de su fecha y hora, el botón para hacerlo solo aparece en las citas programadas cuya hora ya pasó. En las citas futuras no se muestra.

### Estado Atendida (sección 4)

En la base de datos el estado se sigue llamando Completada, como en el script original. En la tabla, el filtro y el detalle de la cita se muestra como Atendida, que es como lo nombra la matriz de permisos.

## RF-02. Cancelar cita

### Anticipación mínima para que el paciente cancele (CA-2 y CA-3)

El paciente solo puede cancelar si faltan al menos 24 horas para la cita, y si faltan exactamente 24 sí se permite. Ese número se puede cambiar en la configuración de la capa de negocio (CITAS_HORAS_MIN_CANCELACION) y no está escrito en el código. Al administrador esta regla no le aplica.

## RF-03. Gestión de administrativos

### Modificar, crear y eliminar administrativos (CA-1, CA-3 y CA-4)

Al modificar un administrativo solo se cambia el nombre, igual que en médicos, donde el usuario y la contraseña tampoco se editan. Para crearlo se usan las mismas reglas de usuario y contraseña que para un médico, así que la contraseña lleva mayúscula, minúscula, número y símbolo, aunque el enunciado solo pide 8 caracteres. Tampoco se puede eliminar al último administrativo, para que el sistema no se quede sin administrador.

### Usuario único (CA-4)

El validador de administrativos revisa que el usuario venga y tenga el formato correcto, pero no puede saber si ya existe porque no consulta la base de datos. Esa revisión la hace la capa de datos: si el usuario ya está registrado, responde con un conflicto (409) y el sistema muestra el mensaje.

## RF-04. Gestión de pacientes

### Ajustes a los endpoints de pacientes (CA-3 y CA-4)

Al revisar los endpoints de pacientes se corrigieron cuatro cosas. No se verificaba el rol, y ahora solo el administrador puede gestionar pacientes. La consulta de un paciente y el listado no devolvían el usuario asociado, que hace falta para saber de quién son las citas y para resetear la contraseña. Al modificar un paciente, la capa de negocio no revisaba los datos; ahora usa las mismas reglas que al crearlo, y lo mismo se hizo en médicos. La cuarta es el mensaje al eliminar un paciente con citas, que se explica a continuación.

### Eliminar un paciente con citas (CA-5)

Si el paciente tiene citas programadas, no se puede eliminar y el sistema lo indica con un mensaje. Si solo tiene citas completadas o canceladas tampoco se elimina, pero el mensaje dice que tiene historial de citas. Se decidió así porque las citas completadas son parte del historial y no se deben borrar (RN-07), y la base de datos no deja eliminar un paciente que todavía tiene citas.

### Cédula al modificar un paciente (CA-1)

La cédula no se puede cambiar al editar un paciente, porque es lo que lo identifica. En el formulario aparece bloqueada.

## RF-05. Cambiar y resetear contraseña

### Reglas de la contraseña nueva y contraseña temporal (CA-2 y CA-5)

A la contraseña nueva se le pide lo que dice el enunciado: al menos 8 caracteres (con un máximo de 64), distinta de la actual y confirmada. No se le exige mayúscula, número ni símbolo, para que el administrador pueda asignar una contraseña temporal fácil de dictar. El administrador la escribe en un diálogo y no puede resetear la suya; para eso está la opción Cambiar contraseña.

## Seguridad por rol (sección 4)

### Control de permisos por rol

Los permisos de cada rol se revisan en un solo lugar: un middleware que se aplica a las rutas del API. Cada ruta indica qué roles pueden usarla, y si el usuario no tiene uno de esos roles, el sistema responde que no tiene permiso (403). Se dejó en la misma carpeta donde están las rutas para no crear una carpeta nueva. Lo que depende de cada registro, como que una cita sea del usuario que la pide, se sigue revisando aparte, porque el middleware solo conoce el rol.

### Médicos solo para el administrador

La matriz de permisos dice que el administrador gestiona los médicos y que el médico solo ve sus citas, pero no aclara si los otros roles pueden ver el catálogo. Se interpretó que no, así que la pantalla de médicos y su opción en el menú solo aparecen para el administrador.

## Otros ajustes

### Especialidades en el formulario de médicos

El formulario de médicos pedía el número de la especialidad. Se agregó una consulta de especialidades para mostrarlas en una lista desplegable.

### Filtros de búsqueda (RF-01, RF-03 y RF-04)

El enunciado pide filtros en las pantallas de citas, pacientes y administrativos, con el mismo comportamiento que el catálogo de médicos. En el proyecto base, el filtro de médicos buscaba sin la última letra escrita. Se corrigió haciendo que la búsqueda se lance al soltar la tecla, cuando el campo ya tiene el texto completo, y se aplicó igual en todos los filtros.

### Pantalla de Inicio

El enunciado no dice qué debe mostrar la pantalla de Inicio. Se puso una bienvenida con el usuario y su rol, el total de citas de hoy, programadas, atendidas y canceladas, y accesos rápidos a las pantallas que ese rol puede usar. El médico y el paciente ven los totales de sus propias citas; el administrador, los de todas.

### Correcciones al código base (instrucción general 6)

Al proyecto base le faltaban dos cosas para funcionar: la contraseña de la base de datos no le llegaba a la capa de datos, y la capa de negocio no tenía forma de enviar actualizaciones parciales (PATCH), que se usan para cancelar, cambiar el estado y cambiar contraseñas. También se arreglaron algunas pruebas automáticas que venían por defecto y no pasaban.

### Archivos de configuración (sección 6)

Como pide el enunciado, los archivos .env con la configuración no se suben al repositorio. En su lugar hay archivos .env.example con valores de ejemplo. Eso no impide levantar el proyecto, porque Docker arma esa configuración al arrancar. El archivo db_password.txt sí se sube, porque Docker lo necesita para la base de datos y solo tiene una contraseña de desarrollo.

En los primeros commits del repositorio quedaron por error los archivos .env, con llaves y contraseñas de desarrollo que no se usan en ningún servidor. Por si acaso, esos valores se cambiaron: la contraseña de MySQL en db_password.txt y las contraseñas de los usuarios de prueba son nuevas, y la llave de los tokens no se toma de ningún archivo, porque Docker genera una nueva cada vez que arranca la capa de negocio.
