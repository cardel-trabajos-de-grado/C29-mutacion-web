# Mutation Testing Online, versión web

Página para practicar la prueba de mutación en Python desde el navegador.

**En línea:** https://cardel-trabajos-de-grado.github.io/C29-mutacion-web/

| | |
|---|---|
| Trabajo de grado | Análisis de pruebas de mutación para pruebas de software en aplicaciones Python |
| Autor | Jorge Steven Reyes Londoño |
| Director | Carlos Andrés Delgado Saavedra |
| Universidad y programa | Universidad del Valle, sede Tuluá. Ingeniería de Sistemas |
| Año | 2021 |
| Código original | [C29-Mutation-Testing-online](https://github.com/cardel-trabajos-de-grado/C29-Mutation-Testing-online), copia de [greyngs/Mutation-Testing-online](https://github.com/greyngs/Mutation-Testing-online) |

La idea, los operadores y dos de los ejemplos vienen del trabajo de grado. El autor construyó la aplicación con Flask y MutPy, y cada programa se ejecutaba en un servidor. Esta versión corre Python en el navegador con [Pyodide](https://pyodide.org), así que el código de quien la usa se queda en su equipo.

## Qué trae

- Seis retos. Cada uno empieza con pruebas que pasan y dejan mutantes vivos.
- Un editor para el programa y otro para las pruebas con `unittest`. También se pueden abrir archivos propios.
- La cobertura de líneas junto al puntaje de mutación.
- El cambio exacto de cada mutante, la prueba que lo detectó o una pista para detectarlo.
- Un modo para predecir el resultado de cada mutante antes de verlo.
- Una marca para los mutantes equivalentes, que los saca del puntaje.
- Los 20 operadores normales y los 7 experimentales, con un ejemplo de cada uno.
- Un reporte de texto para descargar.

## Diferencias con la aplicación original

Los operadores se escribieron de nuevo en `sitio/mutacion.py` con las siglas de MutPy, y algunos mutantes pueden ser distintos. Con el ejemplo `sum.py` del autor salen los tres mutantes de su reporte, con el mismo resultado, y uno más: `return 101`, que sobrevive.

La cobertura se mide en líneas. MutPy la mide en nodos del árbol sintáctico.

## Límites

- El programa va en un solo archivo y usa la biblioteca estándar de Python.
- Se prueban hasta 300 mutantes por corrida.
- Un mutante que no termina se corta por número de pasos. Si un cálculo bloquea a Python, la página lo reinicia a los 20 segundos y cuenta el mutante como tiempo agotado.

## Cómo ejecutarla

Requiere Node y Python 3.11 o posterior.

```bash
./armar.sh
python3 -m http.server -d sitio 8000
```

Pruebas:

```bash
python3 tests/test_mutacion.py
node --test tests/puntaje.test.js
```

## Componentes de terceros

Pyodide se distribuye con licencia MPL 2.0. `armar.sh` lo copia desde npm al armar la página.
