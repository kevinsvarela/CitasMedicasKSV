<?php

declare(strict_types=1);

namespace App\controllers;

use App\Services\DataService;
use App\Validators\CitasValidator;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Citas
{
    private const ROL_ADMIN = 1;
    private const ROL_MEDICO = 2;
    private const ROL_PACIENTE = 3;

    public function __construct(private ContainerInterface $container)
    {
    }

    public function filter(Request $request, Response $response, array $args): Response{
        $params = $request->getQueryParams();
        unset($params['medico_usuario_id'], $params['paciente_usuario_id']);

        try {
            $path = 'citas/filter/' . rawurlencode((string) $args['offset']) . '/' . rawurlencode((string) $args['limit']);
            $upstream = $this->container->get(DataService::class)->get($path, $params);
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function misCitas(Request $request, Response $response, array $args): Response
    {
        $session = $this->session($request);
        $params = $request->getQueryParams();
        unset($params['medico_usuario_id'], $params['paciente_usuario_id']);

        if ($session['rol_id'] === self::ROL_MEDICO) {
            $params['medico_usuario_id'] = $session['usuario_id'];
        } else {
            $params['paciente_usuario_id'] = $session['usuario_id'];
        }

        try {
            $path = 'citas/mis-citas/' . rawurlencode((string) $args['offset']) . '/' . rawurlencode((string) $args['limit']);
            $upstream = $this->container->get(DataService::class)->get($path, $params);
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function read(Request $request, Response $response, array $args): Response
    {
        $session = $this->session($request);
        $id = $args['id'] ?? null;
        $errors = (new CitasValidator())->validateId($id);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $upstream = $this->container->get(DataService::class)->get('citas/' . rawurlencode((string) $id));
            if ($upstream->getStatusCode() !== 200) {
                return $this->proxyResponse($response, $upstream);
            }

            $cita = json_decode((string) $upstream->getBody(), true)['data'] ?? [];
            if (!$this->canAccess($session, $cita)) {
                return $this->forbidden($response);
            }

            return $this->json($response, ['data' => $cita], 200);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function readPaciente(Request $request, Response $response, array $args): Response
    {
        $session = $this->session($request);
        return $this->readById($response, $session, $args['id'] ?? null, 'paciente_id', 'citas/paciente/', 'pacientes/');
    }

    public function readMedico(Request $request, Response $response, array $args): Response
    {
        $session = $this->session($request);
        return $this->readById($response, $session, $args['id'] ?? null, 'medico_id', 'citas/medico/', 'medicos/');
    }

    public function create(Request $request, Response $response, array $args): Response
    {
        $body = $this->readBody($request);
        $data = json_decode($body, true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }

        $validator = new CitasValidator();
        $errors = $validator->validateCreate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $data = $this->normalize($data);

        try {
            $errors = $validator->validateAgenda(
                $this->findCitas('citas/medico/', $data['medico_id']),
                $this->findCitas('citas/paciente/', $data['paciente_id']),
                $data['fecha_hora']
            );
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 409);
            }

            $body = json_encode($data, JSON_THROW_ON_ERROR);
            $upstream = $this->container->get(DataService::class)->post('citas', $body);
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function update(Request $request, Response $response, array $args): Response
    {
        $validator = new CitasValidator();
        $id = $args['id'] ?? null;
        $idErrors = $validator->validateId($id);
        if ($idErrors !== []) {
            return $this->json($response, ['errors' => $idErrors], 422);
        }

        $body = $this->readBody($request);
        $data = json_decode($body, true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }

        try {
            $cita = $this->findCita($id);
            if ($cita === null) {
                return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
            }
            if (($cita['estado'] ?? '') !== 'Programada') {
                return $this->json($response, ['error' => 'Solo se pueden modificar citas programadas.'], 409);
            }

            $errors = $validator->validateUpdate($data, $cita['fecha_hora'] ?? null);
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 422);
            }

            $data = $this->normalize($data);
            $errors = $validator->validateAgenda(
                $this->findCitas('citas/medico/', $data['medico_id'] ?? $cita['medico_id']),
                $this->findCitas('citas/paciente/', $data['paciente_id'] ?? $cita['paciente_id']),
                $data['fecha_hora'] ?? $cita['fecha_hora'],
                $id
            );
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 409);
            }
            $body = json_encode($data, JSON_THROW_ON_ERROR);

            $upstream = $this->container->get(DataService::class)->put('citas/' . rawurlencode((string) $id), $body);
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function cancel(Request $request, Response $response, array $args): Response
    {
        $session = $this->session($request);
        $validator = new CitasValidator();
        $id = $args['id'] ?? null;
        $errors = $validator->validateId($id);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $cita = $this->findCita($id);
            if ($cita === null) {
                return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
            }

            if ($session['rol_id'] !== self::ROL_ADMIN) {
                if (!$this->canAccess($session, $cita)) {
                    return $this->forbidden($response);
                }

                $horasMinimas = $this->container->get('config')->horas_min_cancelacion;
                $errors = $validator->validateCancelacion($cita, $horasMinimas);
            } else {
                $errors = $validator->validateCambioEstado($cita, 'Cancelada');
            }
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 409);
            }

            $upstream = $this->container->get(DataService::class)->patch('citas/cancel/' . rawurlencode((string) $id), '{}');
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function updateEstado(Request $request, Response $response, array $args): Response
    {
        $session = $this->session($request);
        $validator = new CitasValidator();
        $id = $args['id'] ?? null;
        $idErrors = $validator->validateId($id);
        if ($idErrors !== []) {
            return $this->json($response, ['errors' => $idErrors], 422);
        }

        $body = $this->readBody($request);
        $data = json_decode($body, true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }

        $errors = $validator->validateEstado($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        if ($session['rol_id'] === self::ROL_MEDICO && $data['estado'] !== 'Completada') {
            return $this->forbidden($response);
        }

        try {
            $cita = $this->findCita($id);
            if ($cita === null) {
                return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
            }
            if (!$this->canAccess($session, $cita)) {
                return $this->forbidden($response);
            }

            $errors = $validator->validateCambioEstado($cita, $data['estado']);
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 409);
            }

            $upstream = $this->container->get(DataService::class)->patch(
                'citas/estado/' . rawurlencode((string) $id),
                json_encode(['estado' => $data['estado']], JSON_THROW_ON_ERROR)
            );
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function delete(Request $request, Response $response, array $args): Response
    {
        $validator = new CitasValidator();
        $id = $args['id'] ?? null;
        $errors = $validator->validateId($id);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $cita = $this->findCita($id);
            if ($cita === null) {
                return $this->json($response, ['error' => 'Cita no encontrada.'], 404);
            }

            $errors = $validator->validateEliminacion($cita);
            if ($errors !== []) {
                return $this->json($response, ['errors' => $errors], 409);
            }

            $upstream = $this->container->get(DataService::class)->delete('citas/' . rawurlencode((string) $id));
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    private function readById(Response $response, array $session, mixed $id, string $field, string $path, string $ownerPath): Response
    {
        $errors = (new CitasValidator())->validateId($id, $field);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            if ($session['rol_id'] !== self::ROL_ADMIN && !$this->isOwner($ownerPath, $id, $session['usuario_id'])) {
                return $this->forbidden($response);
            }

            $upstream = $this->container->get(DataService::class)->get($path . rawurlencode((string) $id));
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    private function session(Request $request): array
    {
        $token = $request->getAttribute('token');
        $token = is_array($token) ? $token : [];

        return [
            'usuario_id' => (int) ($token['sub'] ?? 0),
            'rol_id' => (int) ($token['rol_id'] ?? 0),
        ];
    }

    private function canAccess(array $session, array $cita): bool
    {
        return match ($session['rol_id']) {
            self::ROL_ADMIN => true,
            self::ROL_MEDICO => (int) ($cita['medico_usuario_id'] ?? 0) === $session['usuario_id'],
            self::ROL_PACIENTE => (int) ($cita['paciente_usuario_id'] ?? 0) === $session['usuario_id'],
            default => false,
        };
    }

    private function isOwner(string $path, mixed $id, int $usuarioId): bool
    {
        $upstream = $this->container->get(DataService::class)->get($path . rawurlencode((string) $id));
        if ($upstream->getStatusCode() !== 200) {
            return false;
        }

        $registro = json_decode((string) $upstream->getBody(), true)['data'] ?? null;
        return is_array($registro) && (int) ($registro['usuario_id'] ?? 0) === $usuarioId;
    }

    private function findCita(mixed $id): ?array
    {
        $upstream = $this->container->get(DataService::class)->get('citas/' . rawurlencode((string) $id));
        if ($upstream->getStatusCode() !== 200) {
            return null;
        }

        $cita = json_decode((string) $upstream->getBody(), true)['data'] ?? null;
        return is_array($cita) ? $cita : null;
    }

    private function findCitas(string $path, mixed $id): array
    {
        $upstream = $this->container->get(DataService::class)->get($path . rawurlencode((string) $id));
        if ($upstream->getStatusCode() !== 200) {
            return [];
        }

        $citas = json_decode((string) $upstream->getBody(), true)['data'] ?? [];
        return is_array($citas) ? $citas : [];
    }

    private function readBody(Request $request): string
    {
        $request->getBody()->rewind();
        return (string) $request->getBody();
    }

    private function normalize(array $data): array
    {
        foreach (['paciente_id', 'medico_id'] as $field) {
            if (array_key_exists($field, $data)) {
                $data[$field] = (int) $data[$field];
            }
        }

        if (array_key_exists('fecha_hora', $data)) {
            $data['fecha_hora'] = trim($data['fecha_hora']);
        }
        if (isset($data['motivo'])) {
            $data['motivo'] = trim($data['motivo']);
            if ($data['motivo'] === '') {
                $data['motivo'] = null;
            }
        }

        return $data;
    }

    private function forbidden(Response $response): Response
    {
        return $this->json($response, ['error' => 'No tiene permiso para realizar esta acción.'], 403);
    }

    private function proxyResponse(Response $response, Response $upstream): Response
    {
        $response->getBody()->write((string) $upstream->getBody());
        return $response
            ->withHeader('Content-Type', $upstream->getHeaderLine('Content-Type') ?: 'application/json; charset=utf-8')
            ->withStatus($upstream->getStatusCode());
    }

    private function json(Response $response, array $payload, int $status): Response
    {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
