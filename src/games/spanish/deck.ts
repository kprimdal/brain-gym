/**
 * The Spanish deck, authored for this game. Standard Castilian (Spain) usage,
 * with a few Málaga-area words marked as such.
 *
 * Format: `@topic level` starts a block; each line is `spanish = english`.
 * Alternative accepted Spanish answers follow the first after ` / `.
 * Nouns carry their article. English glosses are unique across the deck,
 * and so is the first Spanish form (both are tested).
 *
 * Levels: 1 first-week essentials, 2 daily errands, 3 settled-in life,
 * 4 paperwork and specifics, 5 the hard admin and fine detail.
 */
export const DECK_TEXT = `
@basics 1
hola = hello
adiós = goodbye
buenos días = good morning
buenas tardes = good afternoon
buenas noches = good evening, good night
por favor = please
gracias = thank you
muchas gracias = thank you very much
de nada = you're welcome
sí = yes
no = no
vale = okay
perdón = sorry
hasta luego = see you later
hasta mañana = see you tomorrow
¿qué tal? = how are you? (casual)
muy bien = very well
encantado / encantada = pleased to meet you
me llamo = my name is
no entiendo = I don't understand
¿habla inglés? = do you speak English?
más despacio, por favor = more slowly, please

@basics 2
¿puede repetir? = could you repeat that?
no hablo español = I don't speak Spanish
un poco = a little
claro = of course
de acuerdo = all right, agreed
lo siento = I'm sorry (I regret it)
disculpe = excuse me (to get attention)
con permiso = excuse me (to get past)
¿cómo se dice? = how do you say it?
¿qué significa? = what does it mean?
bienvenido = welcome
no sé = I don't know
mucho gusto = nice to meet you
¿y tú? = and you? (informal)
¿y usted? = and you? (formal)

@basics 3
no pasa nada = no problem, never mind
¡qué pena! = what a shame!
ojalá = hopefully
igualmente = likewise
¡enhorabuena! = congratulations!
¡que te vaya bien! = all the best!
¡qué bien! = how nice!, great!
¡venga! = come on!, right then
¡ánimo! = cheer up!, keep going!
¡buen provecho! = enjoy your meal
¡felicidades! = happy birthday!, well done!
¿me puede ayudar? = can you help me?

@cafe 1
un café = a coffee
un café con leche = a coffee with milk
un té = a tea
el agua = the water
un zumo de naranja = an orange juice
la cuenta = the bill (in a café or restaurant)
una cerveza = a beer
un vaso de agua = a glass of water
una tostada = a slice of toast
el azúcar = the sugar
la leche = the milk
el camarero = the waiter
la camarera = the waitress
la mesa = the table

@cafe 2
un cortado = an espresso with a dash of milk
un café solo = a black coffee (espresso)
un descafeinado = a decaf
una botella de agua = a bottle of water
agua con gas = sparkling water
agua sin gas = still water
con hielo = with ice
para llevar = to take away
para tomar aquí = to have here
¿me pone…? = could I have...? (ordering)
¿cuánto es? = how much is it?
un bocadillo = a filled baguette
un cruasán = a croissant
la terraza = the terrace (outdoor tables)
la barra = the bar counter
el vino tinto = the red wine
el vino blanco = the white wine
una copa de vino = a glass of wine
una caña = a small draught beer
leche de avena = oat milk
leche sin lactosa = lactose-free milk

@cafe 3
un pitufo = a small breakfast roll (Málaga)
pan con tomate = bread with tomato
el aceite de oliva = the olive oil
la propina = the tip
¿nos cobra? = can we pay? (asking for the bill)
invito yo = it's on me
una jarra de agua = a jug of water
un tinto de verano = red wine with lemonade
una infusión = a herbal tea
una manzanilla = a camomile tea
los churros = fried dough sticks
el chocolate caliente = the hot chocolate
la merienda = the afternoon snack
el desayuno = the breakfast
la sacarina = the sweetener

@restaurant 1
el restaurante = the restaurant
la comida = the food, lunch
la cena = the dinner
el plato = the plate, dish
el pescado = the fish (as food)
la carne = the meat
el pollo = the chicken
la ensalada = the salad
el postre = the dessert
el pan = the bread
la sopa = the soup

@restaurant 2
la carta = the menu
el menú del día = the set lunch menu
el primer plato = the first course
el segundo plato = the main course
una mesa para dos = a table for two
la reserva = the reservation
el tenedor = the fork
el cuchillo = the knife
la cuchara = the spoon
la servilleta = the napkin
la sal = the salt
la pimienta = the pepper (spice)
¿qué me recomienda? = what do you recommend?
soy vegetariano / soy vegetariana = I'm vegetarian
la tapa = the tapa (small dish)
la ración = the full portion (to share)
media ración = a half portion
está muy rico = it's delicious

@restaurant 3
soy alérgico / soy alérgica = I'm allergic
sin gluten = gluten-free
los frutos secos = the nuts
el marisco = the seafood
el pescaíto frito = the fried fish (Andalusian style)
los boquerones = the fresh anchovies
las gambas = the prawns
los calamares = the squid rings
el pulpo = the octopus
a la plancha = grilled on the hotplate
frito = fried
al horno = oven-baked
poco hecho = rare (meat)
muy hecho = well done (meat)
la guarnición = the side dish
el chiringuito = the beach bar
el aperitivo = the appetiser
el mantel = the tablecloth

@restaurant 4
¿está incluido el servicio? = is service included?
para compartir = to share
el plato combinado = the one-plate meal (meat, egg, chips)
los espetos = sardines grilled on a skewer
¿me trae otra? = could you bring me another one?
está frío = it's cold (food)
la sobremesa = the chat at the table after a meal
el cubierto = the cover charge, place setting
la bebida = the drink
el vino de la casa = the house wine

@food 1
la fruta = the fruit
la verdura = the vegetables
la manzana = the apple
la naranja = the orange
el plátano = the banana
el tomate = the tomato
la patata = the potato
la cebolla = the onion
el huevo = the egg
el queso = the cheese
el jamón = the ham
el arroz = the rice
la pasta = the pasta

@food 2
el ajo = the garlic
la zanahoria = the carrot
la lechuga = the lettuce
el pepino = the cucumber
el pimiento = the bell pepper
la fresa = the strawberry
el limón = the lemon
las uvas = the grapes
la sandía = the watermelon
el melón = the melon
el melocotón = the peach
la pera = the pear
la carne picada = the mince
la ternera = the beef
el cerdo = the pork
el atún = the tuna
el salmón = the salmon
la mantequilla = the butter
el yogur = the yoghurt
la harina = the flour
la barra de pan = the baguette loaf
el pan integral = the wholemeal bread

@food 3
los garbanzos = the chickpeas
las lentejas = the lentils
las judías verdes = the green beans
los guisantes = the peas
las espinacas = the spinach
el aguacate = the avocado
la berenjena = the aubergine
el calabacín = the courgette
la piña = the pineapple
el embutido = the cured sausage meats
el chorizo = the chorizo
la pechuga de pollo = the chicken breast
la nata = the cream
el vinagre = the vinegar
los congelados = the frozen food
una docena = a dozen
medio kilo = half a kilo
cien gramos = a hundred grams
una lata = a tin
un bote = a jar
un paquete = a packet
las aceitunas = the olives

@food 4
el cordero = the lamb
el pavo = the turkey
la levadura = the yeast
la canela = the cinnamon
el perejil = the parsley
las especias = the spices
la fecha de caducidad = the expiry date
ecológico = organic
de temporada = in season
el lomo = the pork loin
la masa = the dough

@shop 1
la tienda = the shop
el supermercado = the supermarket
el mercado = the market
¿cuánto cuesta? = how much does it cost?
barato = cheap
caro = expensive
abierto = open
cerrado = closed
la bolsa = the bag
el dinero = the money
la tarjeta = the card
en efectivo = in cash
el precio = the price

@shop 2
la panadería = the bakery
la carnicería = the butcher's
la pescadería = the fishmonger's
la frutería = the greengrocer's
el estanco = the tobacconist's (stamps too)
la ferretería = the hardware shop
la librería = the bookshop
la papelería = the stationer's
el quiosco = the newsstand
la caja = the checkout, till
¿algo más? = anything else?
nada más, gracias = nothing else, thanks
el tique / el ticket = the receipt (till slip)
el carro = the trolley
la cesta = the basket
las rebajas = the sales
la talla = the size (clothes)
el probador = the fitting room
¿puedo pagar con tarjeta? = can I pay by card?
el cambio = the change (money)
el descuento = the discount
la oferta = the special offer
el dependiente / la dependienta = the shop assistant

@shop 3
¿me lo envuelve? = could you wrap it for me?
devolver = to return (an item)
la devolución = the refund
la cola = the queue
¿quién es el último? = who's last in the queue?
me toca = it's my turn
la sección = the department, section
los grandes almacenes = the department store
el centro comercial = the shopping centre
probarse = to try on
me queda grande = it's too big for me
me queda pequeño = it's too small for me
la garantía = the guarantee
la tarjeta de cliente = the loyalty card
el número de zapato = the shoe size

@shop 4
pagar a plazos = to pay in instalments
la droguería = the household goods shop
¿tiene otra talla? = do you have another size?
está agotado = it's sold out
el escaparate = the shop window
el mostrador = the counter
la etiqueta = the label, price tag
de segunda mano = second-hand

@services 2
el banco = the bank
el cajero automático = the cash machine
sacar dinero = to withdraw money
correos = the post office
el sello = the stamp
la gasolinera = the petrol station
lleno, por favor = fill it up, please
el taller = the car repair garage
la lavandería = the launderette
la tintorería = the dry cleaner's
la peluquería = the hairdresser's
la cita = the appointment
cortarse el pelo = to get a haircut
el fontanero = the plumber
el electricista = the electrician
el cerrajero = the locksmith
no funciona = it doesn't work
la factura = the invoice, utility bill
la contraseña = the password
el cargador = the charger
el móvil / el teléfono móvil = the mobile phone
el repartidor = the delivery driver
el buzón = the letterbox
recoger un paquete = to collect a parcel

@services 3
el presupuesto = the quote (estimate)
¿cuánto tarda? = how long does it take?
arreglar = to fix, repair
la avería = the breakdown, fault
el técnico = the technician
la tarifa = the rate, tariff
la fibra = the fibre broadband
el contador = the meter
la luz = the light, electricity
el agua caliente = the hot water
la tarjeta SIM = the SIM card
recargar el móvil = to top up the phone
el aviso = the notice (delivery slip)
la mensajería = the courier service
el envío = the delivery, shipment

@services 4
dar de alta = to sign up (to a service)
dar de baja = to cancel (a service)
la permanencia = the minimum contract period
la bombona de butano = the butane gas bottle
el corte de luz = the power cut
la compañía eléctrica = the electricity company
el titular del contrato = the contract holder
la lectura del contador = the meter reading

@admin 2
el pasaporte = the passport
el formulario = the form
la firma = the signature
firmar = to sign
la fotocopia = the photocopy
el ayuntamiento = the town hall
la oficina = the office
la cita previa = the booked appointment (online)
el DNI = the Spanish ID card
el NIE = the foreigner's ID number
la dirección = the address
el código postal = the postcode
el número de teléfono = the phone number
el correo electrónico = the email
la fecha de nacimiento = the date of birth
el apellido = the surname
el nombre = the first name

@admin 3
el empadronamiento = the registration at the town hall
el padrón = the municipal register
el certificado = the certificate
la solicitud = the application
solicitar = to apply for
el trámite = the procedure (paperwork)
la ventanilla = the counter window
el turno = the turn, queue number
el plazo = the deadline, time limit
el requisito = the requirement
el justificante = the proof (document)
la Seguridad Social = the social security system
la tarjeta sanitaria = the health card
el contrato = the contract
el contrato de alquiler = the rental contract
la fianza = the deposit
el recibo = the receipt, direct-debit bill
la cuenta bancaria = the bank account
la transferencia = the bank transfer
el impuesto = the tax
el IVA = the VAT
Hacienda = the tax office
la multa = the fine
el seguro = the insurance

@admin 4
la declaración de la renta = the income tax return
el autónomo = the self-employed worker
la cuota de autónomos = the self-employed contribution
la gestoría = the paperwork agency
el abogado = the lawyer
el notario = the notary
la escritura = the property deed
el IBI = the annual property tax
la comunidad de propietarios = the owners' association
la domiciliación bancaria = the direct debit
el titular = the account holder
la nómina = the payslip
el certificado digital = the digital certificate
la sede electrónica = the online government office
el TIE = the foreigner's residence card
el carné de conducir = the driving licence
canjear = to exchange (a licence)
la ITV = the vehicle inspection test
caducado = expired
renovar = to renew
la huella = the fingerprint
la póliza = the insurance policy
adjuntar = to attach
el documento = the document

@admin 5
el volante de empadronamiento = the proof-of-registration slip
la tasa = the official fee
la vida laboral = the employment history report
el número de la Seguridad Social = the social security number
la cotización = the social security contribution
la retención = the tax withholding
el poder notarial = the power of attorney
la plusvalía = the property gains tax
el catastro = the land registry
la referencia catastral = the land registry reference
el certificado de antecedentes penales = the criminal record certificate
la notificación = the official notification
el recurso = the appeal
subsanar = to correct (an application)
compulsar = to certify a copy
la copia compulsada = the certified copy
el registro = the registry office
la declaración responsable = the sworn statement
el modelo = the official form (numbered)

@home 1
la casa = the house, home
el piso = the flat
la puerta = the door
la ventana = the window
la cocina = the kitchen
el baño = the bathroom
el dormitorio = the bedroom
la cama = the bed
la silla = the chair
la llave = the key
el salón = the living room

@home 2
la nevera / el frigorífico = the fridge
el horno = the oven
la lavadora = the washing machine
el lavavajillas = the dishwasher
el armario = the wardrobe, cupboard
el sofá = the sofa
la ducha = the shower
el aire acondicionado = the air conditioning
la calefacción = the heating
el balcón = the balcony
la escalera = the stairs
el ascensor = the lift
el vecino / la vecina = the neighbour
el alquiler = the rent
el casero / la casera = the landlord
la basura = the rubbish
el enchufe = the socket, plug
la bombilla = the light bulb
el grifo = the tap
la toalla = the towel
las sábanas = the sheets
la almohada = the pillow
el espejo = the mirror

@home 3
el tendedero = the clothes airer
la persiana = the roller blind
el toldo = the awning
la piscina = the swimming pool
el portero = the doorman
el garaje = the garage (parking)
el trastero = the storage room
el contenedor = the rubbish container
el reciclaje = the recycling
fregar = to wash up, mop
barrer = to sweep
la fregona = the mop
la escoba = the broom
el microondas = the microwave
la plancha = the iron (for clothes)
planchar = to iron
tender la ropa = to hang out the washing
la gotera = the leak (from the ceiling)
la humedad = the damp
la mudanza = the house move
mudarse = to move house
amueblado = furnished
el inquilino = the tenant
el portal = the building entrance
el interruptor = the light switch

@home 4
el desagüe = the drain
está atascado = it's blocked
han saltado los plomos = the fuses have blown
la cuota de la comunidad = the building's community fees
el portero automático = the entry phone
la cerradura = the lock
el calentador = the water heater
la azotea = the flat roof terrace
la reforma = the renovation
el moho = the mould

@school 1
el colegio = the school
el profesor / la profesora = the teacher
la clase = the class
el libro = the book
los deberes = the homework
el niño = the boy, child
la niña = the girl

@school 2
el alumno / la alumna = the pupil
la mochila = the backpack
el cuaderno = the exercise book
el lápiz = the pencil
el bolígrafo / el boli = the pen
la goma = the eraser
el estuche = the pencil case
el recreo = the break time
el comedor = the school canteen
la reunión = the meeting
las vacaciones = the holidays
el uniforme = the uniform
el patio = the playground
la guardería = the nursery
el instituto = the secondary school
la asignatura = the school subject
el examen = the exam
la nota = the mark, grade
aprobar = to pass (an exam)
suspender = to fail (an exam)

@school 3
la matrícula = the enrolment
matricular = to enrol
el tutor / la tutora = the class tutor
la tutoría = the parent-teacher meeting
la excursión = the school trip
la autorización = the permission slip
las extraescolares = the after-school activities
el boletín de notas = the school report
el curso = the school year
primaria = primary school
la ESO = secondary education (12 to 16)
el bachillerato = the final two school years (16 to 18)
la beca = the grant, scholarship
recoger a los niños = to pick up the children
el aula = the classroom
la pizarra = the board (in class)
la regla = the ruler
las tijeras = the scissors
el pegamento = the glue
el AMPA = the parents' association

@school 4
la educación infantil = early years education (3 to 6)
el horario escolar = the school timetable
la jornada continua = the school day without a lunch break
el libro de texto = the textbook
la ruta escolar = the school bus route
la evaluación = the assessment term
la plaza escolar = the school place
el periodo de adaptación = the settling-in period

@numbers 1
uno = 1
dos = 2
tres = 3
cuatro = 4
cinco = 5
seis = 6
siete = 7
ocho = 8
nueve = 9
diez = 10

@numbers 2
once = 11
doce = 12
trece = 13
catorce = 14
quince = 15
dieciséis = 16
diecisiete = 17
dieciocho = 18
diecinueve = 19
veinte = 20
treinta = 30
cuarenta = 40
cincuenta = 50
sesenta = 60
setenta = 70
ochenta = 80
noventa = 90
cien = 100
cero = 0

@numbers 3
veintiuno = 21
veintidós = 22
veinticinco = 25
treinta y cinco = 35
cuarenta y ocho = 48
noventa y nueve = 99
ciento uno = 101
ciento cincuenta = 150
doscientos = 200
trescientos = 300
quinientos = 500
setecientos = 700
novecientos = 900
mil = 1000
la mitad = the half
el doble = double
primero = first
segundo = second (in order)
tercero = third
último = last

@numbers 4
dos mil = 2000
un millón = a million
mil quinientos = 1500
cuatrocientos noventa = 490
seiscientos sesenta = 660
el diez por ciento = ten percent
un tercio = a third
un cuarto = a quarter
el número par = the even number
el número impar = the odd number
la docena de huevos = a dozen eggs
el treinta por ciento de descuento = thirty percent off

@numbers 5
dos mil veintiséis = 2026
setecientos ochenta y tres = 783
novecientos noventa y nueve = 999
cuatro coma cinco = 4.5
diecisiete mil = 17,000
mil novecientos ochenta = 1980

@time 1
hoy = today
mañana = tomorrow
ayer = yesterday
ahora = now
el día = the day
la semana = the week
el mes = the month
el año = the year
la hora = the hour
¿qué hora es? = what time is it?
lunes = Monday
martes = Tuesday
miércoles = Wednesday
jueves = Thursday
viernes = Friday
sábado = Saturday
domingo = Sunday

@time 2
la mañana = the morning
la tarde = the afternoon, early evening
la noche = the night
el mediodía = midday
la medianoche = midnight
temprano = early
tarde = late
pronto = soon
luego = later
siempre = always
nunca = never
a veces = sometimes
el fin de semana = the weekend
son las tres = it's three o'clock
a las ocho = at eight o'clock
y media = half past
y cuarto = quarter past
menos cuarto = quarter to
enero = January
febrero = February
marzo = March
abril = April
mayo = May
junio = June
julio = July
agosto = August
septiembre = September
octubre = October
noviembre = November
diciembre = December
la primavera = the spring
el verano = the summer
el otoño = the autumn
el invierno = the winter

@time 3
anteayer = the day before yesterday
pasado mañana = the day after tomorrow
la semana que viene = next week
el mes pasado = last month
dentro de una hora = in an hour
hace dos días = two days ago
todos los días = every day
de vez en cuando = now and then
la madrugada = the early hours
el festivo = the public holiday
la siesta = the afternoon nap
¿a qué hora abre? = what time does it open?
¿a qué hora cierra? = what time does it close?
el horario = the timetable, opening hours
la feria = the fair (local festival)
Semana Santa = Easter week
Nochebuena = Christmas Eve
Nochevieja = New Year's Eve
los Reyes = Epiphany (6 January)
un segundo = a second (of time)
el minuto = the minute

@time 4
hacer puente = to take a long weekend
el horario de verano = the summer opening hours
la jornada intensiva = the summer working day (no afternoon)
a primera hora = first thing
a última hora = at the last minute
de madrugada = in the small hours
el lunes que viene = next Monday
cada quince días = every two weeks
a mediados de mes = in the middle of the month
a finales de mes = at the end of the month

@directions 1
aquí = here
allí = there
a la derecha = to the right
a la izquierda = to the left
todo recto = straight on
cerca = near
lejos = far
la calle = the street
¿dónde está…? = where is...?
la playa = the beach
el centro = the town centre

@directions 2
la plaza = the square
la esquina = the corner
el semáforo = the traffic lights
la rotonda = the roundabout
el cruce = the crossroads
enfrente de = opposite
al lado de = next to
detrás de = behind
delante de = in front of
entre = between
gire = turn (instruction)
siga = keep going (instruction)
cruce la calle = cross the street
la primera calle = the first street
la avenida = the avenue
el paseo marítimo = the seafront promenade
el puerto = the port, harbour
el barrio = the neighbourhood
el puente = the bridge
los aseos = the toilets

@directions 3
a cinco minutos = five minutes away
andando = on foot
¿está lejos? = is it far?
estoy perdido / estoy perdida = I'm lost
hacia = towards
hasta = as far as, until
al final de la calle = at the end of the street
la segunda a la derecha = the second on the right
dar la vuelta = to turn around
subir = to go up
bajar = to go down
la cuesta = the slope, hill
el paso de cebra = the zebra crossing
la acera = the pavement
las afueras = the outskirts
la urbanización = the housing estate (development)
el norte = the north
el sur = the south
el este = the east
el oeste = the west
el mapa = the map

@directions 4
el polígono industrial = the industrial estate
el callejón = the alley
a mano derecha = on the right-hand side
justo enfrente = right opposite
pasado el semáforo = just past the traffic lights
la salida de la autovía = the motorway exit
el casco antiguo = the old town
coja la segunda salida = take the second exit

@transport 1
el coche = the car
el autobús = the bus
el tren = the train
el taxi = the taxi
el aeropuerto = the airport
la estación = the station
el billete = the ticket
la parada = the stop

@transport 2
coger el autobús = to take the bus
la parada de autobús = the bus stop
ida y vuelta = return (ticket)
solo ida = one way (ticket)
el andén = the platform
el retraso = the delay
aparcar = to park
el aparcamiento = the car park
la gasolina = the petrol
el gasóleo = the diesel
el cercanías = the local commuter train
la bici / la bicicleta = the bike
el carril bici = the cycle lane
la moto = the motorbike
el metro = the underground (metro)
la salida = the exit, departure
la entrada = the entrance
la llegada = the arrival

@transport 3
el atasco = the traffic jam
la autovía = the dual carriageway
la autopista de peaje = the toll motorway
el vuelo = the flight
la puerta de embarque = the boarding gate
la tarjeta de embarque = the boarding pass
la maleta = the suitcase
el equipaje = the luggage
facturar = to check in (bags)
el bonobús = the bus pass
validar = to validate (a ticket)
el conductor / la conductora = the driver
el cinturón = the seat belt
el alquiler de coches = the car hire
la zona azul = the pay-and-display parking zone
la grúa = the tow truck
el transbordo = the change (of train or bus)

@transport 4
ceda el paso = give way
prohibido aparcar = no parking
el radar = the speed camera
la rueda pinchada = the flat tyre
adelantar = to overtake
el arcén = the hard shoulder
el peaje = the toll
la ventanilla del coche = the car window
el carril = the lane
el límite de velocidad = the speed limit
el aparcamiento subterráneo = the underground car park
la tarjeta de transporte = the travel card

@health 1
el médico = the doctor
la farmacia = the pharmacy
me duele = it hurts
el hospital = the hospital
enfermo = ill
la cabeza = the head
el dolor = the pain

@health 2
el centro de salud = the health centre
la receta = the prescription
la pastilla = the pill
el jarabe = the cough syrup
tengo fiebre = I have a temperature
tengo tos = I have a cough
me duele la cabeza = I have a headache
me duele la garganta = I have a sore throat
me duele el estómago = I have a stomach ache
la tirita = the plaster (for a cut)
el dentista = the dentist
urgencias = the emergency department
la ambulancia = the ambulance
la espalda = the back (of the body)
el brazo = the arm
la pierna = the leg
el pie = the foot
la mano = the hand
el ojo = the eye
el oído = the ear (inner)
la boca = the mouth
el diente = the tooth

@health 3
estoy resfriado / estoy resfriada = I have a cold
la gripe = the flu
la alergia = the allergy
la crema solar = the sun cream
la insolación = the sunstroke
la picadura = the insect bite
el ibuprofeno = the ibuprofen
la tensión = the blood pressure
el análisis de sangre = the blood test
la vacuna = the vaccine
el seguro médico = the health insurance
mareado = dizzy
vomitar = to vomit
el esguince = the sprain
la herida = the wound
la quemadura = the burn

@health 4
la baja médica = the sick leave
el médico de cabecera = the family doctor (GP)
el especialista = the specialist
la radiografía = the X-ray
el volante = the referral note
la cita con el especialista = the specialist appointment
los puntos = the stitches
la consulta = the consulting room, surgery
el prospecto = the medicine leaflet
la tarjeta sanitaria europea = the European health card

@people 1
el hombre = the man
la mujer = the woman, wife
la familia = the family
el padre = the father
la madre = the mother
el hijo = the son
la hija = the daughter
el hermano = the brother
la hermana = the sister
el amigo = the friend (male)
la amiga = the friend (female)

@people 2
los padres = the parents
los abuelos = the grandparents
el marido = the husband
el novio = the boyfriend
la novia = the girlfriend
el bebé = the baby
el chico = the young man, lad
la chica = the young woman
el señor = the gentleman, Mr
la señora = the lady, Mrs
el jefe / la jefa = the boss
el compañero de trabajo = the colleague
el primo = the cousin (male)
el tío = the uncle
la tía = the aunt

@people 3
la pareja = the partner, couple
el sobrino = the nephew
la sobrina = the niece
el nieto = the grandson
la nieta = the granddaughter
casado = married
soltero = single
divorciado = divorced
jubilado = retired
el cumpleaños = the birthday
la boda = the wedding
los suegros = the in-laws

@verbs 1
querer = to want
necesitar = to need
tener = to have
ir = to go
venir = to come
hablar = to speak
comer = to eat
beber = to drink
pagar = to pay
comprar = to buy
vivir = to live
trabajar = to work

@verbs 2
abrir = to open
cerrar = to close
esperar = to wait
buscar = to look for
encontrar = to find
llamar = to call
saber = to know (a fact)
conocer = to know (a person or place)
poder = to be able to
hacer = to do, make
decir = to say
ver = to see
entender = to understand
ayudar = to help
llevar = to carry, take
traer = to bring
empezar = to begin
terminar = to finish
volver = to come back
salir = to go out, leave
entrar = to go in
reservar = to book

@verbs 3
quedar = to meet up
probar = to try, taste
alquilar = to rent
cambiar = to change
enviar = to send
recoger = to pick up, collect
dejar = to leave (something), let
olvidar = to forget
acordarse = to remember
preguntar = to ask (a question)
pedir = to ask for, order
conducir = to drive
aprender = to learn
enseñar = to teach, show
cobrar = to charge (money)
devolver el dinero = to give a refund

@verbs 4
tardar = to take (time)
hacer cola = to queue
rellenar = to fill in (a form)
apuntarse = to sign up (for a class)
darse cuenta = to realise
echar de menos = to miss (someone)
merecer la pena = to be worth it
quedarse = to stay

@weather 1
hace calor = it's hot
hace frío = it's cold (weather)
hace sol = it's sunny
llueve = it's raining
el tiempo = the weather, time

@weather 2
hace viento = it's windy
está nublado = it's cloudy
la tormenta = the storm
el paraguas = the umbrella
la lluvia = the rain
el sol = the sun

@weather 3
el pronóstico = the forecast
la ola de calor = the heatwave
el terral = the hot inland wind (Málaga)
la humedad del aire = the humidity
el levante = the east wind
la temperatura = the temperature
bajo cero = below zero
`
