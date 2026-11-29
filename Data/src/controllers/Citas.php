<?php

declare(strict_types=1);

namespace App\controllers;

use Illuminate\Database\QueryException;
use App\Models\CitasModel;
use App\Models\PacienteModel;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

class Citas
{
    private const ESTADOS = ['Programada', 'Completada', 'Cancelada'];

    public function __construct(private ContainerInterface $container)   {  }

    public function create(Request $request, Response $response, array $args): Response
    {
        $eloquent = $this->container->get('eloquent');
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $patientId = $data['paciente_id'] ?? null;
        $doctorId = $data['medico_id'] ?? null;
        $dateTime = trim((string) ($data['fecha_hora'] ?? ''));
        $reason = isset($data['motivo']) ? trim((string) $data['motivo']) : null;
        if ($reason !== null && $reason === '') {
            $reason = null;
        }
        if ($reason !== null && mb_strlen($reason) > 500) {
            return $this->json($response, ['error' => 'El motivo debe tener máximo 500 caracteres.'], 422);
        }

        if (isset($data['paciente_usuario_id'])) {
            $paciente = PacienteModel::query()
                ->where('usuario_id', $data['paciente_usuario_id'])
                ->first();
            if ($paciente === null) {
                return $this->json($response, ['error' => 'El usuario no tiene un paciente asociado.'], 422);
            }
            $patientId = $paciente->id;
        }

        if (
            CitasModel::query()
                ->where('paciente_id', $patientId)
                ->where('fecha_hora', $dateTime)
                ->where('estado', 'Programada')
                ->exists()
        ) {
            return $this->json($response, ['error' => 'El paciente ya tiene una cita programada en ese horario.'], 409);
        }

        try {
            $eloquent->connection()->statement(
                'CALL sp_crear_cita(?, ?, ?, ?, @resultado)',
                [$patientId, $doctorId, $dateTime, $reason]
            );
            $result = $eloquent->connection()->selectOne('SELECT @resultado AS resultado');
            $message = (string) ($result->resultado ?? '');
        } catch (QueryException $exception) {
            if ($this->esDuplicado($exception)) {
                return $this->json($response, ['error' => 'El médico ya tiene una cita programada en ese horario.'], 409);
            }
            return $this->json($response, [
                'error' => 'No fue posible agendar la cita. Verifique que el paciente y el médico existan.',
            ], 422);
        }

        if (str_starts_with($message, 'Error:')) {
            return $this->json($response, ['error' => $message], 409);
        }

        return $this->json($response, ['message' => $message], 201);
    }

    public function readPaciente(Request $request, Response $response, array $args): Response
    {
        $patientId = $args['id'] ?? $request->getQueryParams()['paciente_id'] ?? null;

        $eloquent = $this->container->get('eloquent');
        $citas = $eloquent->connection()->select(
            'CALL sp_obtener_citas_paciente(?)',
            [$patientId]
        );
        $status = sizeOf($citas) > 0 ? 200 : 404;
        return $this->json($response, ['data' => $citas], $status);
    }
    public function readMedico(Request $request, Response $response, array $args): Response
    {
        $doctorId = $args['id'] ?? $request->getQueryParams()['medico_id'] ?? null;

        $eloquent = $this->container->get('eloquent');
        $citas = $eloquent->connection()->select(
            'CALL sp_obtener_citas_medico(?)',
            [$doctorId]
        );
        $status = sizeOf($citas) > 0 ? 200 : 404;
        return $this->json($response, ['data' => $citas], $status);
    }

    public function update(Request $request, Response $response, array $args): Response
    {
        $eloquent = $this->container->get('eloquent');
        $cita = CitasModel::find($args['id'] ?? null);
        if ($cita === null) {
            return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $changes = array_intersect_key($data, array_flip(['paciente_id', 'medico_id', 'fecha_hora', 'motivo']));
        if (isset($changes['motivo']) && mb_strlen(trim((string) $changes['motivo'])) > 500) {
            return $this->json($response, ['error' => 'El motivo debe tener máximo 500 caracteres.'], 422);
        }

        if ($cita->estado !== 'Programada') {
            return $this->json($response, ['error' => 'Solo se pueden modificar citas programadas.'], 409);
        }

        $updatedDoctorId = $changes['medico_id'] ?? $cita->medico_id;
        $updatedPatientId = $changes['paciente_id'] ?? $cita->paciente_id;
        $updatedDateTime = $changes['fecha_hora'] ?? $cita->fecha_hora;
        if (
            CitasModel::query()
                ->where('medico_id', $updatedDoctorId)
                ->where('fecha_hora', $updatedDateTime)
                ->where('estado', 'Programada')
                ->where('id', '<>', $cita->id)
                ->exists()
        ) {
            return $this->json($response, ['error' => 'El médico ya tiene una cita programada en ese horario.'], 409);
        }
        if (
            CitasModel::query()
                ->where('paciente_id', $updatedPatientId)
                ->where('fecha_hora', $updatedDateTime)
                ->where('estado', 'Programada')
                ->where('id', '<>', $cita->id)
                ->exists()
        ) {
            return $this->json($response, ['error' => 'El paciente ya tiene una cita programada en ese horario.'], 409);
        }

        try {
            $cita->fill($changes);
            $cita->save();
        } catch (QueryException $exception) {
            if ($this->esDuplicado($exception)) {
                return $this->json($response, ['error' => 'El médico ya tiene una cita programada en ese horario.'], 409);
            }
            return $this->json($response, [
                'error' => 'No fue posible actualizar la cita. Verifique que el paciente y el médico existan.',
            ], 422);
        }

        return $this->json($response, ['data' => $cita->toArray()], 200);
    }

    public function read(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');

        $cita = CitasModel::query()
            ->select([
                'citas.id',
                'citas.paciente_id',
                'pacientes.nombre_completo as paciente',
                'pacientes.usuario_id as paciente_usuario_id',
                'citas.medico_id',
                'medicos.nombre_completo as medico',
                'medicos.usuario_id as medico_usuario_id',
                'especialidades.nombre as especialidad',
                'citas.fecha_hora',
                'citas.estado',
                'citas.motivo',
            ])
            ->join('pacientes', 'citas.paciente_id', '=', 'pacientes.id')
            ->join('medicos', 'citas.medico_id', '=', 'medicos.id')
            ->join('especialidades', 'medicos.especialidad_id', '=', 'especialidades.id')
            ->where('citas.id', $args['id'] ?? null)
            ->first();

        if ($cita === null) {
            return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
        }

        return $this->json($response, ['data' => $cita->toArray()], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');

        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, [
                'error' => 'El offset debe ser mayor o igual a 0 y el límite debe estar entre 1 y 100.',
            ], 422);
        }

        $params = $request->getQueryParams();
        $patient = trim((string) ($params['paciente'] ?? ''));
        $doctor = trim((string) ($params['medico'] ?? ''));
        $status = trim((string) ($params['estado'] ?? ''));
        $dateFrom = trim((string) ($params['fecha_desde'] ?? ''));
        $dateTo = trim((string) ($params['fecha_hasta'] ?? ''));
        $doctorUserId = filter_var($params['medico_usuario_id'] ?? null, FILTER_VALIDATE_INT);
        $patientUserId = filter_var($params['paciente_usuario_id'] ?? null, FILTER_VALIDATE_INT);

        $query = CitasModel::query()
            ->select([
                'citas.id',
                'citas.paciente_id',
                'pacientes.nombre_completo as paciente',
                'citas.medico_id',
                'medicos.nombre_completo as medico',
                'especialidades.nombre as especialidad',
                'citas.fecha_hora',
                'citas.estado',
                'citas.motivo',
            ])
            ->join('pacientes', 'citas.paciente_id', '=', 'pacientes.id')
            ->join('medicos', 'citas.medico_id', '=', 'medicos.id')
            ->join('especialidades', 'medicos.especialidad_id', '=', 'especialidades.id');

        if ($patient !== '') {
            $query->where('pacientes.nombre_completo', 'like', "%{$patient}%");
        }
        if ($doctor !== '') {
            $query->where('medicos.nombre_completo', 'like', "%{$doctor}%");
        }
        if (in_array($status, self::ESTADOS, true)) {
            $query->where('citas.estado', $status);
        }
        if ($dateFrom !== '' && \DateTime::createFromFormat('Y-m-d', $dateFrom)) {
            $query->whereDate('citas.fecha_hora', '>=', $dateFrom);
        }
        if ($dateTo !== '' && \DateTime::createFromFormat('Y-m-d', $dateTo)) {
            $query->whereDate('citas.fecha_hora', '<=', $dateTo);
        }
        if ($doctorUserId !== false && $doctorUserId !== null) {
            $query->where('medicos.usuario_id', $doctorUserId);
        }
        if ($patientUserId !== false && $patientUserId !== null) {
            $query->where('pacientes.usuario_id', $patientUserId);
        }

        $total = (clone $query)->count('citas.id');
        $citas = $query
            ->orderBy('citas.fecha_hora', 'desc')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $citas,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total,
            ],
        ], 200);
    }

    public function misCitas(Request $request, Response $response, array $args): Response
    {
        $params = $request->getQueryParams();
        $doctorUserId = filter_var($params['medico_usuario_id'] ?? null, FILTER_VALIDATE_INT);
        $patientUserId = filter_var($params['paciente_usuario_id'] ?? null, FILTER_VALIDATE_INT);
        if ($doctorUserId === false && $patientUserId === false) {
            return $this->json($response, ['error' => 'Debe indicar el usuario del médico o del paciente.'], 422);
        }

        return $this->filter($request, $response, $args);
    }

    public function cancel(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $cita = CitasModel::find($args['id'] ?? null);
        if ($cita === null) {
            return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
        }

        if ($cita->estado !== 'Programada') {
            return $this->json($response, ['error' => 'Solo se pueden cancelar citas programadas.'], 409);
        }

        $cita->estado = 'Cancelada';
        $cita->save();

        return $this->json($response, ['data' => $cita->toArray()], 200);
    }

    public function updateEstado(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $cita = CitasModel::find($args['id'] ?? null);
        if ($cita === null) {
            return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $status = trim((string) ($data['estado'] ?? ''));

        if (!in_array($status, ['Completada', 'Cancelada'], true)) {
            return $this->json($response, ['error' => 'Estado inválido.'], 422);
        }

        if ($cita->estado !== 'Programada') {
            return $this->json($response, ['error' => 'Solo las citas programadas pueden cambiar de estado.'], 409);
        }

        $cita->estado = $status;
        $cita->save();

        return $this->json($response, ['data' => $cita->toArray()], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $cita = CitasModel::find($args['id'] ?? null);
        if ($cita === null) {
            return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
        }

        if ($cita->estado !== 'Cancelada') {
            return $this->json($response, ['error' => 'Solo se pueden eliminar citas canceladas.'], 409);
        }

        $cita->delete();

        return $this->json($response, ['message' => 'Cita eliminada exitosamente.'], 200);
    }

    // 1062 = violación de índice único (uq_cita_medico_horario)
    private function esDuplicado(QueryException $exception): bool
    {
        return (int) ($exception->errorInfo[1] ?? 0) === 1062;
    }

    private function json(Response $response, array $payload, int $status): Response
    {
        $response->getBody()->write(json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        ));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}