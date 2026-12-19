const pruebas = (modulo, nombres, cuerpo) => `import unittest
from ${modulo} import ${nombres}


class Pruebas(unittest.TestCase):

${cuerpo}
`;

export const RETOS = [
  {
    id: "suma", titulo: "La rama olvidada", modulo: "sum",
    meta: "Es el ejemplo del trabajo original. Una prueba pasa y aun así hay una línea que nadie ejecuta. Agrega la prueba que falta.",
    fuente: `def suma(a,b):
    c = a+b
    if a == b:
        return 100
    return c
`,
    pruebas: `import unittest
from sum import suma

class Test_sum(unittest.TestCase):
    
    def test_1(self):
        self.assertEqual(suma(1,2), 3)
`,
  },
  {
    id: "borde", titulo: "El valor del borde", modulo: "notas",
    meta: "Las pruebas ejecutan todas las líneas y dos mutantes sobreviven. Una sola nota los detecta a los dos. ¿Cuál es?",
    fuente: `def aprueba(nota):
    if nota >= 3.0:
        return True
    return False
`,
    pruebas: pruebas("notas", "aprueba", `    def test_nota_alta(self):
        self.assertTrue(aprueba(4.5))

    def test_nota_baja(self):
        self.assertFalse(aprueba(1.0))`),
  },
  {
    id: "datos", titulo: "Datos que no distinguen", modulo: "calc",
    meta: "También viene del trabajo original: cuatro funciones y cuatro pruebas con el número 2. Cambia los datos para que cada operación dé un resultado propio.",
    fuente: `def add(a,b):
    return a + b

def sub(a,b):
    return a - b

def mul(a,b):
    return a * b

def div(a,b):
    return a / b
`,
    pruebas: `from unittest import TestCase
from calc import add, sub, mul, div

class calcTest(TestCase):

    def test_add(self):
        self.assertEqual(add(2,2),4)
    
    def test_sub(self):
        self.assertEqual(sub(2,2),0)
    
    def test_mul(self):
        self.assertEqual(mul(2,2),4)
    
    def test_div(self):
        self.assertEqual(div(2,2),1)
`,
  },
  {
    id: "condiciones", titulo: "Dos condiciones", modulo: "tienda",
    meta: "El descuento depende de dos cosas a la vez. Prueba también los casos en que solo se cumple una.",
    fuente: `def total(precio, unidades, es_socio):
    valor = precio * unidades
    if es_socio and unidades >= 10:
        valor = valor * 0.9
    return valor
`,
    pruebas: pruebas("tienda", "total", `    def test_socio_con_muchas_unidades(self):
        self.assertAlmostEqual(total(100, 20, True), 1800)

    def test_sin_descuento(self):
        self.assertEqual(total(100, 2, False), 200)`),
  },
  {
    id: "equivalente", titulo: "El mutante equivalente", modulo: "lista",
    meta: "Un mutante cambia el código y el programa sigue dando lo mismo con cualquier lista. Búscalo entre los que sobreviven y márcalo como equivalente.",
    fuente: `def maximo(numeros):
    mayor = numeros[0]
    for n in numeros:
        if n > mayor:
            mayor = n
    return mayor
`,
    pruebas: pruebas("lista", "maximo", `    def test_un_elemento(self):
        self.assertEqual(maximo([7]), 7)

    def test_iguales(self):
        self.assertEqual(maximo([4, 4]), 4)`),
  },
  {
    id: "herencia", titulo: "Clases que heredan", modulo: "figuras",
    meta: "Las pruebas miran solo una parte del objeto. Comprueba el resto para detectar los cambios en la herencia.",
    fuente: `class Figura:
    lados = 0

    def __init__(self, nombre):
        self.nombre = nombre

    def area(self):
        return 0


class Rectangulo(Figura):
    lados = 4

    def __init__(self, base, altura):
        super().__init__("rectángulo")
        self.base = base
        self.altura = altura

    def area(self):
        return self.base * self.altura
`,
    pruebas: pruebas("figuras", "Rectangulo", `    def test_area(self):
        self.assertEqual(Rectangulo(3, 5).area(), 15)`),
  },
];
