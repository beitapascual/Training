// Gramos por persona y estimaciones de kcal, proteínas, hidratos y grasa por 100 g.
const ingredients={
 pan:['pan para tostar',250,9,47,3], pavo:['pavo en lonchas',105,19,2,2], cebolla:['cebolla',40,1.1,9,0.1],
 aceite:['aceite de oliva',884,0,0,100], pollo:['pechuga de pollo',120,23,0,2.6], arroz:['arroz en crudo',360,7,79,0.7],
 pimiento:['pimiento',31,1,6,0.3], calabacin:['calabacín',17,1.2,3.1,0.3], cherry:['tomates cherry',18,0.9,3.9,0.2],
 yogur:['yogur natural',62,4,4.7,3.3], limon:['zumo de limón',22,0.4,6.9,0.2], merluza:['merluza',80,17,0,1.2],
 patata:['patata',77,2,17,0.1], zanahoria:['zanahoria',41,0.9,10,0.2], huevo:['huevo sin cáscara (100 g ≈ 2 huevos)',143,12.6,0.7,9.5],
 garbanzos:['garbanzos cocidos y escurridos',130,7,18,3], espinacas:['espinacas',23,2.9,3.6,0.4],
 salmon:['salmón',208,20,0,13], pasta:['pasta seca',350,12,72,1.8], tomate:['tomate triturado',29,1.4,4.8,0.3],
 guisantes:['guisantes',81,5.4,14,0.4], champinones:['champiñones',22,3.1,3.3,0.3]
};
const recipes=[
 ['tostada','Tostada de pavo con cebolla caramelizada',25,{pan:80,pavo:90,cebolla:150,aceite:8},[
   'Corta la cebolla en tiras y ponla en una sartén con el aceite y una pizca de sal.',
   'Cocina a fuego bajo 18–22 minutos. Remueve y añade una cucharada de agua si se pega.',
   'Tuesta el pan y reparte por encima el pavo y la cebolla. Añade pimienta al gusto.']],
 ['arroz-pollo','Arroz con pollo, verduras y salsa de yogur y limón',30,{pollo:140,arroz:65,pimiento:100,calabacin:120,cherry:100,yogur:65,limon:15,aceite:8},[
   'Cuece el arroz según el paquete. Trocea el pollo, el pimiento y el calabacín; parte los tomates por la mitad.',
   'Dora el pollo con el aceite hasta que esté bien hecho y resérvalo. En la misma sartén, saltea el pimiento y el calabacín 6–8 minutos. Añade los tomates y devuelve el pollo a la sartén.',
   'Mezcla el yogur, el limón, pimienta y una pizca de sal. Sirve con el arroz y añade la salsa al final.']],
 ['merluza','Merluza al limón con patata y zanahoria',25,{merluza:160,patata:230,zanahoria:120,limon:15,aceite:8},[
   'Corta la patata y la zanahoria en dados y cuécelas 12–15 minutos, hasta que estén tiernas.',
   'Cocina la merluza en la sartén con el aceite hasta que esté opaca y se separe en lascas.',
   'Sirve con las verduras escurridas, limón y pimienta.']],
 ['garbanzos','Garbanzos salteados con espinacas y huevo',15,{garbanzos:160,espinacas:100,huevo:100,aceite:8},[
   'Enjuaga y escurre los garbanzos. Saltéalos cuatro minutos con el aceite.',
   'Añade las espinacas y cocina hasta que bajen de volumen.',
   'Casca los huevos y tapa la sartén hasta que cuajen. Sazona con pimienta o pimentón.']],
 ['salmon','Salmón con arroz y guisantes',25,{salmon:140,arroz:55,guisantes:100,limon:15,aceite:5},[
   'Cuece el arroz. Añade los guisantes durante los últimos minutos según el paquete.',
   'Cocina el salmón con el aceite, primero sobre la piel, hasta que el centro se haga.',
   'Sirve el pescado con el arroz, los guisantes y un poco de zumo de limón.']],
 ['pasta','Pasta con pavo, tomate y calabacín',25,{pasta:75,pavo:110,tomate:140,calabacin:150,aceite:8},[
   'Cuece la pasta y reserva un poco del agua de cocción.',
   'Saltea el calabacín en dados 6 minutos. Añade el tomate y deja que reduzca otros 5 minutos.',
   'Incorpora el pavo en tiras y la pasta. Añade una cucharada del agua de cocción si hace falta.']],
 ['tortilla','Tortilla de champiñones con tostada y tomates',15,{huevo:100,champinones:140,pan:60,cherry:120,aceite:8},[
   'Lamina los champiñones y saltéalos hasta que pierdan el agua.',
   'Bate los huevos, viértelos en la sartén y cuaja la tortilla.',
   'Tuesta el pan y sirve con los tomates partidos.']],
 ['pollo-patata','Pollo con patatas y pimientos',30,{pollo:140,patata:220,pimiento:150,aceite:8},[
   'Corta la patata en dados y cuécela 10–12 minutos, hasta que esté tierna.',
   'Saltea los pimientos cortados en tiras. Añade el pollo troceado y cocina hasta que esté bien hecho.',
   'Incorpora la patata escurrida a la sartén y dórala un par de minutos.']],
 ['arroz-huevo','Arroz salteado con huevo y verduras',20,{arroz:60,huevo:100,guisantes:80,zanahoria:100,aceite:8},[
   'Cuece el arroz. Corta la zanahoria en dados y saltéala con los guisantes.',
   'Añade los huevos batidos y remueve hasta que cuajen.',
   'Incorpora el arroz escurrido, mezcla y saltea un minuto más.']]
].map(([id,name,minutes,items,steps])=>({id,name,minutes,items,steps}));
