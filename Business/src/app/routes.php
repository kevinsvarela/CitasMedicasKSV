<?php
namespace App\controllers;

use Slim\Routing\RouteCollectorProxy;

$app->group('/api', function(RouteCollectorProxy $api) {
    $api->group('/auth', function(RouteCollectorProxy $endpoint) {
        $endpoint->post('/login', Auth::class . ':login');
        $endpoint->delete('/loggout/{id}', Auth::class . ':loggout');
        $endpoint->patch('/refresh-session/{id}', Auth::class . ':refreshSession');
    });
    $api->group('/especialidades', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('', Especialidad::class . ':read');
    });
    $api->group('/usuarios', function(RouteCollectorProxy $endpoint) {
        $endpoint->patch('/password', Usuario::class . ':changePassword');
        $endpoint->patch('/reset-password/{id}', Usuario::class . ':resetPassword');
    });
    $api->group('/administradores', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Administrador::class . ':filter');
        $endpoint->get('/{id}', Administrador::class . ':read');
        $endpoint->post('', Administrador::class . ':create');
        $endpoint->put('/{id}', Administrador::class . ':update');
        $endpoint->delete('/{id}', Administrador::class . ':delete');
    });
    $api->group('/medicos', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('[/{id}]', Medico::class . ':read');
        $endpoint->get('/filter/{offset}/{limit}', Medico::class . ':filter');
        $endpoint->post('', Medico::class . ':create');
        $endpoint->put('/{id}', Medico::class . ':update');
        $endpoint->delete('/{id}', Medico::class . ':delete');
    });
    $api->group('/pacientes', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('[/{id}]', Paciente::class . ':read');
        $endpoint->get('/filter/{offset}/{limit}', Paciente::class . ':filter');
        $endpoint->post('', Paciente::class . ':create');
        $endpoint->put('/{id}', Paciente::class . ':update');
        $endpoint->delete('/{id}', Paciente::class . ':delete');
    });
    $api->group('/citas', function(RouteCollectorProxy $endpoint) {
        $endpoint->get('/filter/{offset}/{limit}', Citas::class . ':filter');
        $endpoint->get('/mis-citas/{offset}/{limit}', Citas::class . ':misCitas');
        $endpoint->get('/paciente/{id}', Citas::class . ':readPaciente');
        $endpoint->get('/medico/{id}', Citas::class . ':readMedico');
        $endpoint->get('/{id}', Citas::class . ':read');
        $endpoint->post('', Citas::class . ':create');
        $endpoint->put('/{id}', Citas::class . ':update');
        $endpoint->patch('/cancel/{id}', Citas::class . ':cancel');
        $endpoint->patch('/estado/{id}', Citas::class . ':updateEstado');
        $endpoint->delete('/{id}', Citas::class . ':delete');
    });
});
