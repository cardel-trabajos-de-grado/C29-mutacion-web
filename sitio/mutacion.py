"""Prueba de mutación para programas de un solo archivo.

Cada mutante es una copia del programa con un cambio pequeño en el texto. El
texto que se muestra es el mismo que se ejecuta. Los 27 operadores y sus siglas
son los de MutPy, la herramienta que usaba la aplicación original.
"""
import ast
import io
import sys
import types
import unittest
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import dataclass

MAX_MUTANTES = 300
PASOS_MINIMOS = 20_000
PASOS_ORIGINAL = 2_000_000

DEFECTO = ["AOD", "AOR", "ASR", "BCR", "COD", "COI", "CRP", "DDL", "EHD", "EXS",
           "IHD", "IOD", "IOP", "LCR", "LOD", "LOR", "ROR", "SCD", "SCI", "SIR"]
EXPERIMENTALES = ["CDI", "OIL", "RIL", "SDI", "SDL", "SVD", "ZIL"]


@dataclass(frozen=True)
class Mutante:
    operador: str
    linea: int
    fuente: str


class LimiteDePasos(BaseException):
    """Se deriva de BaseException para que un `except Exception` no la atrape."""


# ---------------------------------------------------------------- edición de texto

class Programa:
    """Texto de un programa con su árbol, para reemplazar un nodo por otro texto."""

    def __init__(self, fuente):
        self.fuente = fuente
        self.arbol = ast.parse(fuente)
        self._datos = fuente.encode()
        self._inicio = [0]
        for linea in self._datos.splitlines(keepends=True):
            self._inicio.append(self._inicio[-1] + len(linea))
        self.padre = {hijo: nodo for nodo in ast.walk(self.arbol) for hijo in ast.iter_child_nodes(nodo)}
        self.clases = {n.name: n for n in ast.walk(self.arbol) if isinstance(n, ast.ClassDef)}
        self.docstrings = {
            id(n.body[0].value) for n in ast.walk(self.arbol)
            if isinstance(n, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef))
            and n.body and isinstance(n.body[0], ast.Expr) and isinstance(n.body[0].value, ast.Constant)
        }

    def _posicion(self, linea, columna):
        return self._inicio[linea - 1] + columna

    def texto(self, nodo):
        desde = self._posicion(nodo.lineno, nodo.col_offset)
        return self._datos[desde:self._posicion(nodo.end_lineno, nodo.end_col_offset)].decode()

    def reemplazar(self, nodo, nuevo):
        desde = self._posicion(nodo.lineno, nodo.col_offset)
        hasta = self._posicion(nodo.end_lineno, nodo.end_col_offset)
        return (self._datos[:desde] + nuevo.encode() + self._datos[hasta:]).decode()

    def entre(self, izquierda, derecha, viejo, nuevo):
        """Cambia un operador escrito entre dos nodos y deja el resto del texto igual."""
        desde = self._posicion(izquierda.end_lineno, izquierda.end_col_offset)
        hasta = self._posicion(derecha.lineno, derecha.col_offset)
        medio = self._datos[desde:hasta].decode().replace(viejo, nuevo, 1)
        return (self._datos[:desde] + medio.encode() + self._datos[hasta:]).decode()

    def insertar_linea(self, sentencia, texto):
        """Escribe una línea antes de la sentencia, con su misma sangría."""
        desde = self._posicion(sentencia.lineno, sentencia.col_offset)
        nueva = texto + "\n" + " " * sentencia.col_offset
        return (self._datos[:desde] + nueva.encode() + self._datos[desde:]).decode()

    def agregar_linea(self, sentencia, texto):
        """Escribe una línea después de la sentencia, con su misma sangría."""
        hasta = self._posicion(sentencia.end_lineno, sentencia.end_col_offset)
        nueva = "\n" + " " * sentencia.col_offset + texto
        return (self._datos[:hasta] + nueva.encode() + self._datos[hasta:]).decode()

    def reemplazar_bloque(self, cuerpo, texto):
        desde = self._posicion(cuerpo[0].lineno, cuerpo[0].col_offset)
        hasta = self._posicion(cuerpo[-1].end_lineno, cuerpo[-1].end_col_offset)
        return (self._datos[:desde] + texto.encode() + self._datos[hasta:]).decode()

    def borrar_decorador(self, decorador):
        lineas = self._datos.splitlines(keepends=True)
        del lineas[decorador.lineno - 1:decorador.end_lineno]
        return b"".join(lineas).decode()

    def heredados(self, clase):
        """Clases base de `clase` que están en el mismo archivo."""
        bases, pendientes = [], [clase]
        while pendientes:
            for base in pendientes.pop().bases:
                encontrada = self.clases.get(getattr(base, "id", None))
                if encontrada is not None and encontrada not in bases:
                    bases.append(encontrada)
                    pendientes.append(encontrada)
        return bases


# ---------------------------------------------------------------------- operadores

ARITMETICOS = {ast.Add: ("+", ["-"]), ast.Sub: ("-", ["+"]), ast.Mult: ("*", ["/", "//", "**"]),
               ast.Div: ("/", ["*", "//"]), ast.FloorDiv: ("//", ["*", "/"]),
               ast.Mod: ("%", ["*"]), ast.Pow: ("**", ["*"])}
BITS = {ast.BitAnd: ("&", ["|"]), ast.BitOr: ("|", ["&"]), ast.BitXor: ("^", ["&"]),
        ast.LShift: ("<<", [">>"]), ast.RShift: (">>", ["<<"])}
RELACIONALES = {ast.Lt: ("<", [">", "<="]), ast.Gt: (">", ["<", ">="]), ast.LtE: ("<=", [">=", "<"]),
                ast.GtE: (">=", ["<=", ">"]), ast.Eq: ("==", ["!="]), ast.NotEq: ("!=", ["=="])}
FUNCION = (ast.FunctionDef, ast.AsyncFunctionDef)
BUCLE = (ast.For, ast.While)


def es_texto(nodo):
    return isinstance(nodo, ast.JoinedStr) or isinstance(nodo, ast.Constant) and isinstance(nodo.value, (str, bytes))


def operar(p, n, tabla):
    if isinstance(n, ast.BinOp) and type(n.op) in tabla and not (es_texto(n.left) or es_texto(n.right)):
        viejo, nuevos = tabla[type(n.op)]
        for nuevo in nuevos:
            yield p.entre(n.left, n.right, viejo, nuevo)


def aor(p, n):
    yield from operar(p, n, ARITMETICOS)
    if isinstance(n, ast.UnaryOp) and isinstance(n.op, (ast.USub, ast.UAdd)):
        signo = "+" if isinstance(n.op, ast.USub) else "-"
        yield p.reemplazar(n, signo + p.texto(n)[1:])


def aod(p, n):
    if isinstance(n, ast.UnaryOp) and isinstance(n.op, (ast.USub, ast.UAdd)):
        yield p.reemplazar(n, p.texto(n)[1:].lstrip())


def asr(p, n):
    if isinstance(n, ast.AugAssign) and type(n.op) in ARITMETICOS and not es_texto(n.value):
        viejo, nuevos = ARITMETICOS[type(n.op)]
        for nuevo in nuevos:
            yield p.entre(n.target, n.value, viejo + "=", nuevo + "=")


def bcr(p, n):
    if isinstance(n, ast.Break):
        yield p.reemplazar(n, "continue")
    if isinstance(n, ast.Continue):
        yield p.reemplazar(n, "break")


def cod(p, n):
    if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
        yield p.reemplazar(n, p.texto(n)[3:].lstrip())
    if isinstance(n, ast.Compare) and len(n.ops) == 1 and isinstance(n.ops[0], ast.NotIn):
        yield p.entre(n.left, n.comparators[0], "not in", "in")


def coi(p, n):
    if isinstance(n, (ast.If, ast.While, ast.IfExp)):
        yield p.reemplazar(n.test, f"not ({p.texto(n.test)})")
    if isinstance(n, ast.Compare) and len(n.ops) == 1 and isinstance(n.ops[0], ast.In):
        yield p.entre(n.left, n.comparators[0], "in", "not in")


def crp(p, n):
    if not isinstance(n, ast.Constant) or id(n) in p.docstrings or isinstance(p.padre.get(n), ast.JoinedStr):
        return
    if isinstance(n.value, (int, float)) and not isinstance(n.value, bool):
        yield p.reemplazar(n, repr(n.value + 1))
    if isinstance(n.value, str):
        yield p.reemplazar(n, repr("mutante" if n.value != "mutante" else "otro"))
        if n.value:
            yield p.reemplazar(n, "''")


def ddl(p, n):
    for decorador in getattr(n, "decorator_list", []):
        yield p.borrar_decorador(decorador)


def ehd(p, n):
    if isinstance(n, ast.ExceptHandler) and not isinstance(n.body[0], ast.Raise):
        yield p.reemplazar_bloque(n.body, "raise")


def exs(p, n):
    if isinstance(n, ast.ExceptHandler) and not isinstance(n.body[0], ast.Pass):
        yield p.reemplazar_bloque(n.body, "pass")


def lcr(p, n):
    if isinstance(n, ast.BoolOp):
        viejo, nuevo = ("and", "or") if isinstance(n.op, ast.And) else ("or", "and")
        partes = [f"({p.texto(v)})" if isinstance(v, (ast.BoolOp, ast.IfExp)) else p.texto(v) for v in n.values]
        yield p.reemplazar(n, f" {nuevo} ".join(partes))


def lod(p, n):
    if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Invert):
        yield p.reemplazar(n, p.texto(n)[1:].lstrip())


def ror(p, n):
    if isinstance(n, ast.Compare):
        lados = [n.left, *n.comparators]
        for i, op in enumerate(n.ops):
            viejo, nuevos = RELACIONALES.get(type(op), ("", []))
            for nuevo in nuevos:
                yield p.entre(lados[i], lados[i + 1], viejo, nuevo)


def sir(p, n):
    if isinstance(n, ast.Slice):
        partes = [n.lower, n.upper, n.step]
        for i, parte in enumerate(partes):
            if parte is not None:
                textos = ["" if x is None or j == i else p.texto(x) for j, x in enumerate(partes)]
                yield p.reemplazar(n, ":".join(textos if textos[2] else textos[:2]))


def metodo_de_clase(p, n):
    """Clase que contiene el método, o None."""
    clase = p.padre.get(n)
    return clase if isinstance(n, FUNCION) and isinstance(clase, ast.ClassDef) else None


def llamada_super(sentencia, metodo):
    """Dice si la sentencia es `super().metodo(...)`, sola o asignada."""
    llamada = getattr(sentencia, "value", None)
    funcion = getattr(llamada, "func", None)
    return (isinstance(funcion, ast.Attribute) and funcion.attr == metodo
            and isinstance(funcion.value, ast.Call) and getattr(funcion.value.func, "id", "") == "super")


def redefine(p, n):
    clase = metodo_de_clase(p, n)
    return clase is not None and any(
        isinstance(x, FUNCION) and x.name == n.name for base in p.heredados(clase) for x in base.body)


def iod(p, n):
    if redefine(p, n):
        clase = metodo_de_clase(p, n)
        if len(clase.body) == 1:
            yield p.reemplazar_bloque(clase.body, "pass")
        elif not n.decorator_list:
            yield p.reemplazar(n, "pass")


def ihd(p, n):
    clase = p.padre.get(n)
    if isinstance(n, ast.Assign) and isinstance(clase, ast.ClassDef):
        nombres = {getattr(x, "id", None) for x in n.targets}
        heredados = {getattr(t, "id", None) for base in p.heredados(clase) for s in base.body
                     if isinstance(s, ast.Assign) for t in s.targets}
        if nombres & heredados:
            yield p.reemplazar(n, "pass")


def iop(p, n):
    if not redefine(p, n) or len(n.body) < 2:
        return
    for i, sentencia in enumerate(n.body):
        if llamada_super(sentencia, n.name) and isinstance(sentencia, ast.Expr):
            resto = [p.texto(s) for j, s in enumerate(n.body) if j != i]
            sangria = "\n" + " " * n.body[0].col_offset
            if i != 0:
                yield p.reemplazar_bloque(n.body, sangria.join([p.texto(sentencia), *resto]))
            if i != len(n.body) - 1:
                yield p.reemplazar_bloque(n.body, sangria.join([*resto, p.texto(sentencia)]))


def scd(p, n):
    padre = p.padre.get(n)
    if isinstance(n, ast.Expr) and isinstance(padre, FUNCION) and llamada_super(n, padre.name):
        yield p.reemplazar(n, "pass")


def sci(p, n):
    if redefine(p, n) and not any(llamada_super(s, n.name) for s in ast.walk(n)):
        argumentos = ", ".join(a.arg for a in n.args.args[1:])
        yield p.insertar_linea(n.body[0], f"super().{n.name}({argumentos})")


def decorar(p, n, nombre):
    if metodo_de_clase(p, n) is not None and not n.decorator_list and not n.name.startswith("__"):
        yield p.insertar_linea(n, "@" + nombre)


def oil(p, n):
    if isinstance(n, BUCLE) and n.body[0].lineno > n.lineno:
        yield p.agregar_linea(n.body[-1], "break")


def zil(p, n):
    if isinstance(n, BUCLE) and n.body[0].lineno > n.lineno:
        yield p.insertar_linea(n.body[0], "break")


def ril(p, n):
    if isinstance(n, ast.For):
        yield p.reemplazar(n.iter, f"reversed(list({p.texto(n.iter)}))")


def sdl(p, n):
    if isinstance(n, (ast.Assign, ast.AugAssign, ast.Expr, ast.Return, ast.Raise, ast.Delete)):
        if not (isinstance(n, ast.Expr) and id(n.value) in p.docstrings):
            yield p.reemplazar(n, "pass")


def svd(p, n):
    if isinstance(n, ast.Attribute) and getattr(n.value, "id", "") == "self":
        yield p.reemplazar(n, n.attr)


OPERADORES = {
    "AOD": aod, "AOR": aor, "ASR": asr, "BCR": bcr, "COD": cod, "COI": coi, "CRP": crp, "DDL": ddl,
    "EHD": ehd, "EXS": exs, "IHD": ihd, "IOD": iod, "IOP": iop, "LCR": lcr, "LOD": lod,
    "LOR": lambda p, n: operar(p, n, BITS), "ROR": ror, "SCD": scd, "SCI": sci, "SIR": sir,
    "CDI": lambda p, n: decorar(p, n, "classmethod"), "OIL": oil, "RIL": ril,
    "SDI": lambda p, n: decorar(p, n, "staticmethod"), "SDL": sdl, "SVD": svd, "ZIL": zil,
}


def generar(fuente, operadores=DEFECTO):
    """Lista de mutantes en el orden del programa, sin repetidos ni textos que no compilan."""
    programa = Programa(fuente)
    vistos, mutantes = {fuente}, []
    for nodo in ast.walk(programa.arbol):
        for sigla in operadores:
            for texto in OPERADORES[sigla](programa, nodo):
                if texto not in vistos and compila(texto):
                    vistos.add(texto)
                    mutantes.append(Mutante(sigla, linea_cambiada(fuente, texto), texto))
    return sorted(mutantes, key=lambda m: m.linea)


def compila(fuente):
    try:
        compile(fuente, "<mutante>", "exec", dont_inherit=True)
        return True
    except (SyntaxError, ValueError):
        return False


def linea_cambiada(antes, despues):
    # En bytes, splitlines corta en los mismos saltos que el analizador de Python.
    viejas, nuevas = antes.encode().splitlines(), despues.encode().splitlines()
    return next((i for i, (a, b) in enumerate(zip(viejas, nuevas), 1) if a != b), len(viejas))


# ----------------------------------------------------------------------- ejecución

class Resultado(unittest.TestResult):
    """Guarda qué prueba falló y con qué excepción."""

    def __init__(self):
        super().__init__()
        self.fallas = []

    def anotar(self, prueba, error):
        self.fallas.append((nombre_prueba(prueba), error[0], error[1]))

    def addFailure(self, test, err):
        super().addFailure(test, err)
        self.anotar(test, err)

    def addError(self, test, err):
        super().addError(test, err)
        self.anotar(test, err)

    def addSubTest(self, test, subtest, err):
        super().addSubTest(test, subtest, err)
        if err is not None:
            self.anotar(test, err)


def nombre_prueba(prueba):
    return getattr(prueba, "_testMethodName", str(prueba))


def ejecutar(nombre, fuente, pruebas, max_pasos, detener):
    """Corre las pruebas contra la fuente. Devuelve resultado, pasos, líneas cubiertas y salida."""
    archivo = f"{nombre}.py"
    pasos, lineas, excedido = 0, set(), False

    def rastrear(marco, evento, _):
        nonlocal pasos, excedido
        propio = marco.f_code.co_filename == archivo
        if not propio and marco.f_code.co_filename != "pruebas.py":
            return None
        if evento == "line":
            pasos += 1
            if propio:
                lineas.add(marco.f_lineno)
            if pasos > max_pasos:
                excedido = True
                raise LimiteDePasos()
        return rastrear

    modulo, modulo_pruebas = types.ModuleType(nombre), types.ModuleType("pruebas")
    anterior = sys.modules.get(nombre)
    sys.modules[nombre] = modulo
    resultado, salida = Resultado(), io.StringIO()
    resultado.failfast = detener
    try:
        with redirect_stdout(salida), redirect_stderr(salida):
            sys.settrace(rastrear)
            try:
                exec(compile(fuente, archivo, "exec", dont_inherit=True), modulo.__dict__)
                exec(compile(pruebas, "pruebas.py", "exec", dont_inherit=True), modulo_pruebas.__dict__)
                suite = unittest.defaultTestLoader.loadTestsFromModule(modulo_pruebas)
                suite.run(resultado)
            except (Exception, SystemExit, LimiteDePasos) as error:
                resultado.fallas.append(("al cargar el archivo", type(error), error))
            finally:
                sys.settrace(None)
    finally:
        if anterior is None:
            sys.modules.pop(nombre, None)
        else:
            sys.modules[nombre] = anterior
    return resultado, pasos, lineas, excedido, salida.getvalue()


def lineas_ejecutables(fuente):
    """Líneas con instrucciones, según el propio compilador."""
    lineas, pendientes = set(), [compile(fuente, "x", "exec", dont_inherit=True)]
    while pendientes:
        codigo = pendientes.pop()
        lineas |= {linea for _, _, linea in codigo.co_lines() if linea}
        pendientes += [c for c in codigo.co_consts if isinstance(c, types.CodeType)]
    return lineas


def describir(error):
    texto = str(error).strip().splitlines()
    return f"{type(error).__name__}: {texto[0]}" if texto else type(error).__name__


def probar_original(nombre, fuente, pruebas):
    """Las pruebas tienen que pasar en el programa original antes de mutarlo."""
    for etiqueta, texto in (("programa", fuente), ("pruebas", pruebas)):
        try:
            ast.parse(texto)
        except SyntaxError as error:
            return {"ok": False, "motivo": "sintaxis", "donde": etiqueta, "linea": error.lineno, "detalle": error.msg}
    resultado, pasos, lineas, excedido, salida = ejecutar(nombre, fuente, pruebas, PASOS_ORIGINAL, False)
    fallas = [{"prueba": p, "detalle": describir(e)} for p, _, e in resultado.fallas]
    if excedido:
        return {"ok": False, "motivo": "pasos", "fallas": fallas}
    if fallas:
        return {"ok": False, "motivo": "fallan", "fallas": fallas, "pruebas": resultado.testsRun}
    if resultado.testsRun == 0:
        return {"ok": False, "motivo": "sin_pruebas"}
    ejecutables = lineas_ejecutables(fuente)
    return {"ok": True, "pruebas": resultado.testsRun, "pasos": pasos, "salida": salida[:2000],
            "cubiertas": sorted(lineas & ejecutables), "ejecutables": sorted(ejecutables)}


def probar_mutante(nombre, mutante, pruebas, pasos_original, factor=5):
    """Estado del mutante: muerto, vivo, tiempo o incompetente."""
    limite = max(PASOS_MINIMOS, int(pasos_original * factor))
    resultado, _, _, excedido, _ = ejecutar(nombre, mutante.fuente, pruebas, limite, True)
    if excedido:
        return {"estado": "tiempo", "prueba": "", "detalle": ""}
    if not resultado.fallas:
        return {"estado": "vivo", "prueba": "", "detalle": ""}
    prueba, tipo, error = resultado.fallas[0]
    estado = "incompetente" if issubclass(tipo, TypeError) else "muerto"
    return {"estado": estado, "prueba": prueba, "detalle": describir(error)}
