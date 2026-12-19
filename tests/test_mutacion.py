import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "sitio"))
import mutacion as m  # noqa: E402

SUMA = "def suma(a,b):\n    c = a+b\n    if a == b:\n        return 100\n    return c\n"
PRUEBA = ("import unittest\nfrom sum import suma\n\nclass T(unittest.TestCase):\n"
          "    def test_1(self):\n        self.assertEqual(suma(1,2), 3)\n")


def cambios(fuente, sigla):
    """Solo las líneas distintas de cada mutante, sin sangría."""
    salida = []
    for mutante in m.generar(fuente, [sigla]):
        viejas = fuente.splitlines()
        salida.append([x.strip() for x in mutante.fuente.splitlines() if x not in viejas])
    return salida


class Operadores(unittest.TestCase):
    CASOS = {
        "AOD": ("x = -a\n", [["x = a"]]),
        "AOR": ("x = a  + b  # nota\n", [["x = a  - b  # nota"]]),
        "ASR": ("x = 1\nx -= 2\n", [["x += 2"]]),
        "BCR": ("for i in y:\n    break\n", [["continue"]]),
        "COD": ("x = not a\ny = 1 not in b\n", [["x = a"], ["y = 1 in b"]]),
        "COI": ("if a:\n    pass\n", [["if not (a):"]]),
        "CRP": ("x = 4\n", [["x = 5"]]),
        "DDL": ("@d\ndef f():\n    pass\n", [[]]),
        "EHD": ("try:\n    f()\nexcept E:\n    x = 1\n", [["raise"]]),
        "EXS": ("try:\n    f()\nexcept E:\n    x = 1\n", [["pass"]]),
        "LCR": ("x = a and (b or c)\n", [["x = a or (b or c)"], ["x = a and (b and c)"]]),
        "LOD": ("x = ~a\n", [["x = a"]]),
        "LOR": ("x = a & b\n", [["x = a | b"]]),
        "ROR": ("x = a < b\n", [["x = a > b"], ["x = a <= b"]]),
        "SIR": ("x = a[1:n]\n", [["x = a[:n]"], ["x = a[1:]"]]),
        "IHD": ("class A:\n    k = 1\nclass B(A):\n    k = 2\n", [["pass"]]),
        "IOD": ("class A:\n    def f(self): return 1\nclass B(A):\n    def f(self): return 2\n", [["pass"]]),
        "IOP": ("class A:\n    def f(self): pass\nclass B(A):\n    def f(self):\n        super().f()\n        y = 1\n", None),
        "SCD": ("class A:\n    def f(self): x = 1\nclass B(A):\n    def f(self):\n        super().f()\n", [["pass"]]),
        "SCI": ("class A:\n    def f(self, n): pass\nclass B(A):\n    def f(self, n):\n        y = 1\n", [["super().f(n)"]]),
        "CDI": ("class A:\n    def f(self): pass\n", [["@classmethod"]]),
        "SDI": ("class A:\n    def f(self): pass\n", [["@staticmethod"]]),
        "OIL": ("for i in y:\n    f(i)\n", [["break"]]),
        "ZIL": ("while y:\n    f(1)\n", [["break"]]),
        "RIL": ("for i in y:\n    f(i)\n", [["for i in reversed(list(y)):"]]),
        "SDL": ("x = 1\n", [["pass"]]),
        "SVD": ("class A:\n    def f(self):\n        return self.x\n", [["return x"]]),
    }

    def test_hay_un_caso_por_operador(self):
        self.assertEqual(set(self.CASOS), set(m.OPERADORES))
        self.assertEqual(set(m.DEFECTO + m.EXPERIMENTALES), set(m.OPERADORES))

    def test_cada_operador(self):
        for sigla, (fuente, esperado) in self.CASOS.items():
            with self.subTest(sigla):
                if esperado is None:
                    self.assertEqual(len(m.generar(fuente, [sigla])), 1)
                else:
                    self.assertCountEqual(cambios(fuente, sigla), esperado)

    def test_respeta_tildes_y_docstrings(self):
        fuente = 'def f(año):\n    """Niñez."""\n    return "é" + año * 2\n'
        self.assertEqual(cambios(fuente, "CRP"), [["return 'mutante' + año * 2"], ["return '' + año * 2"], ['return "é" + año * 3']])

    def test_linea_con_salto_de_pagina(self):
        self.assertEqual([x.linea for x in m.generar("x = y\x0c\nz = a + b\n", ["AOR"])], [2])

    def test_precedencia(self):
        self.assertEqual(cambios("x = (a + b) * c\n", "AOR")[-1], ["x = (a - b) * c"])


class Ejecucion(unittest.TestCase):
    def correr(self, fuente, pruebas, operadores=m.DEFECTO, nombre="sum"):
        base = m.probar_original(nombre, fuente, pruebas)
        self.assertTrue(base["ok"], base)
        return [(x, m.probar_mutante(nombre, x, pruebas, base["pasos"])) for x in m.generar(fuente, operadores)]

    def test_ejemplo_del_autor(self):
        estados = {x.fuente.splitlines()[x.linea - 1].strip(): r["estado"] for x, r in self.correr(SUMA, PRUEBA)}
        self.assertEqual(estados, {"c = a-b": "muerto", "if a != b:": "muerto",
                                   "if not (a == b):": "muerto", "return 101": "vivo"})

    def test_cobertura(self):
        base = m.probar_original("sum", SUMA, PRUEBA)
        self.assertEqual(sorted(set(base["ejecutables"]) - set(base["cubiertas"])), [4])

    def test_bucle_infinito_se_corta(self):
        fuente = "def f(n):\n    while n > 0:\n        n -= 1\n    return n\n"
        pruebas = PRUEBA.replace("suma(1,2), 3", "f(3), 0").replace("import suma", "import f")
        self.assertIn("tiempo", [r["estado"] for _, r in self.correr(fuente, pruebas, ["ASR"])])

    def test_errores_del_original(self):
        self.assertEqual(m.probar_original("sum", SUMA, PRUEBA.replace("3)", "4)"))["motivo"], "fallan")
        self.assertEqual(m.probar_original("sum", SUMA, "x = 1\n")["motivo"], "sin_pruebas")
        self.assertEqual(m.probar_original("sum", "def f(:\n", PRUEBA)["donde"], "programa")
        self.assertEqual(m.probar_original("otro", SUMA, PRUEBA)["motivo"], "fallan")
        self.assertEqual(m.probar_original("sum", "while True:\n    pass\n", PRUEBA)["motivo"], "pasos")

    def test_no_deja_rastro(self):
        self.correr(SUMA, PRUEBA)
        self.assertNotIn("sum", sys.modules)
        self.assertIsNone(sys.gettrace())


if __name__ == "__main__":
    unittest.main()
