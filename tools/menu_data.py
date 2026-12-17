"""El Machete menu, from the DoorDash store (Dandridge), Dec 17 2026.

Prices are DoorDash prices; in-store prices may differ. Descriptions are our own short rewrites.
Each item: name, desc, price ('$16' or None), optional:
  tags   list of V (vegetarian), HOT (spicy), POP (popular on DoorDash)
  img    file in assets/img (no extension); feature=True makes it the big card
  imgcls 'wide' or 'tall' for feature images
  kw     extra search words
  pricetext  shown instead of a price
Sections: (id, title, chip label, note, items)
"""
V, HOT, POP = 'V', 'HOT', 'POP'

def d(name, price, desc, **kw):
    kw.update(name=name, price=price, desc=desc)
    return kw

MENU = [
  ('starters', 'Dips & Nachos', 'Dips & Nachos', 'Grab a dip for the table.', [
    d('Cheese Dip', '$7', 'Creamy white cheese dip with spices and bits of jalapeño.', tags=[V, POP],
      img='chips-basket', alt='Basket of tortilla chips for dipping', kw='queso #1 best seller'),
    d('Nacho Locos', '$13', 'Crispy nachos with ground beef, shredded chicken, queso and beans, topped with lettuce and sour cream.',
      img='d-nachos', alt='Nachos with ground beef, cheese sauce, jalapeños and crema'),
    d('Guacamole Dip', '$9', 'Avocado, tomato, onion, cilantro, jalapeño and lime.', tags=[V], kw='guac'),
    d('Loco Dip', '$8', 'Cheese dip with seasoned beef and pico de gallo.', tags=[POP]),
    d('Loco Shrimp Dip', '$9', 'Cheese dip with grilled shrimp and pico de gallo.'),
    d('Chorizo Dip', '$9', 'Melted cheese with Mexican sausage, finished with pico.'),
    d('Bean Dip', '$6', 'Refried beans and melted cheese, smooth and creamy.', tags=[V]),
    d('Nacho Fajitas', '$13', 'Fajita chicken or steak with sautéed onions and peppers on crispy chips. Mix both for a little extra.', tags=[POP]),
    d('Chori Nachos', '$14', 'Nachos with cheese sauce, chorizo and chicken.'),
    d('Queso Flameado', '$12', 'Melted Monterey Jack with chorizo, onions, peppers and tomatoes. Served with tortillas.'),
    d('Taco Salad', '$12', 'Crispy flour tortilla bowl with your meat, melted cheese, lettuce, pico and sour cream.'),
  ]),
  ('specialties', 'House Specialties', 'Specialties', 'Plates the kitchen is proud of.', [
    d('Carne Asada', '$17', 'Marinated steak with charred jalapeño, green onions, pico and avocado. Rice, beans and tortillas.',
      img='steak', alt='Grilled carne asada steak', feature=True, kw='steak'),
    d('Pollo Loco', '$14', 'Marinated chicken under melted cheese, with Mexican rice and tortillas.', tags=[POP],
      img='chicken', alt='Grilled chicken breast', kw='chicken #2 best seller'),
    d('Costillas De Res', '$16', 'Marinated bone-in beef ribs with casamiento rice, black beans, nopal and salad.',
      img='ribs', alt='Grilled beef ribs', kw='ribs beef'),
    d('El Machete Platter', '$15', 'Grilled chicken, steak and chorizo over rice, smothered in cheese sauce. With tortillas.', tags=[POP]),
    d('Molcajete Ranchero', '$25', 'Served sizzling in a hot stone molcajete: steak, pork chop, chicken, chorizo, shrimp, cactus, queso fresco and green sauce.',
      kw='sharing stone bowl'),
    d('Piña Loca', '$22', 'Steak, chicken, shrimp and chorizo in white cheese sauce with pineapple, served inside a real pineapple.', kw='pineapple pina'),
    d('La Arrachera', '$22', 'Skirt steak on a sizzling plate with jalapeños, green onions, elote and sausage. Rice, charro beans, tortillas.', kw='skirt steak',
      img='arrachera', alt='Skirt steak on a sizzling plate with grilled jalapeño, chiles, onions and lime'),
    d('Steak and Shrimp Platter', '$22', 'Marinated steak and grilled shrimp with salad and rice.',
      img='steak-shrimp-platter', alt='T-bone steak with grilled shrimp, Mexican rice, lettuce, pico and sour cream', kw='surf turf'),
    d('Chicken & Shrimp Platter', '$15', 'Grilled chicken and shrimp in cheese sauce, with rice, lettuce and pico.'),
    d('Tamales De "Mamá"', '$15', 'Two homemade tamales under white cheese sauce, with rice and beans. Mom really makes them.', kw='tamales mama'),
    d('Chori-Pollo', '$14', 'Grilled chicken and chorizo under white cheese, with rice, beans and tortillas.'),
    d('Arroz Con Pollo', '$15', 'Marinated chicken breast and sautéed vegetables with melted cheese over rice.'),
    d('Chuletas De Puerco', '$15', 'Pork chops with casamiento rice, black beans, salad and fried plantains.', kw='pork chops'),
    d('Carnita', '$15', 'Tender pork tips with nopal pico or salad, rice and beans.', kw='carnitas pork'),
    d('Chiles Rellenos Platter', '$15', 'Two homemade chiles rellenos in cheese sauce, with rice and beans.'),
    d('Traditional Huarache', '$15', 'Flat oval of masa topped with chopped steak, avocado, lettuce, tomato and sour cream.'),
    d('Taquitos Mexicanos', '$13', 'Three rolled corn tortillas with shredded chicken, lettuce, pico and sour cream. With rice.', kw='flautas'),
    d('Hawaiian Chicken Platter', '$13', 'Fajita chicken with onions and pineapple under white cheese, with rice, pico and tortillas.'),
  ]),
  ('fajitas', 'Fajitas', 'Fajitas', 'Every fajita comes with beans, rice, lettuce, sour cream, pico de gallo and corn or flour tortillas.', [
    d('Texas Fajitas', '$16', 'Steak, chicken and shrimp with grilled peppers, onions and tomatoes.', tags=[POP],
      img='texas-fajitas-plate', alt='Texas Fajitas plate: steak, chicken and shrimp with peppers, rice, beans, lettuce and lime', feature=True, imgcls='plate'),
    d('Fajita Chicken', '$15', 'Marinated chicken strips with peppers and onions.'),
    d('Fajita Steak', '$15', 'Steak strips with peppers and onions.'),
    d('Shrimp Fajitas', '$17', 'Grilled shrimp with sautéed vegetables.'),
    d('Hawaiian Fajitas', '$15', 'Marinated chicken, grilled onions and juicy pineapple.'),
    d('Fajita Combo (For Two)', '$27', 'Chicken or steak with onions, peppers and tomatoes, enough for two.', kw='sharing'),
    d('Parrillada Fajitas (For Three or More)', '$37', 'A big skillet of chicken, steak, shrimp and pork tips with vegetables. Feeds three or more.', kw='sharing family'),
  ]),
  ('burritos', 'Burritos & Quesadillas', 'Burritos & More', '', [
    d('Super Combo Burrito', '$16', 'Flour tortilla packed with rice, beans, sour cream, cheese and your meat.',
      img='d-burrito', alt='Burrito cut in half', kw='burrito'),
    d('Chimichangas', '$14', 'Your choice of meat in a flour tortilla, fried golden and covered in white cheese sauce.', tags=[POP],
      img='d-chimichanga', alt='Chimichanga topped with guacamole, pico and crema', kw='chimichanga #3 best seller'),
    d('Texas Quesadilla', '$16', 'Steak, chicken, shrimp and cheese in a flour tortilla.', tags=[POP],
      img='d-quesadilla', alt='Quesadilla with guacamole and pico'),
    d('Enchiladas Locas', '$15', 'One each: cheese, beef, shredded chicken and bean enchilada, under green sauce.',
      img='d-enchiladas', alt='Enchiladas covered in sauce with rice and beans', kw='enchilada'),
    d('Quesadilla Loca', '$15', 'Grilled chicken quesadilla with rice, under white cheese sauce.', tags=[POP]),
    d('El Machete Burrito', '$15', 'Grilled chicken with chorizo and pork tips, Mexican rice and refried beans.'),
    d('Burrito Tejano', '$15', 'Grilled chicken and steak with vegetables, rice and beans, under white cheese sauce.'),
    d('Burrito Mojado', '$15', 'Rice, refried beans and sirloin steak with onion, topped with green salsa.', kw='wet burrito'),
    d('Burrito De Carne Asada', '$13', 'Sirloin steak and onions, smothered in hot salsa verde and white cheese sauce.'),
    d('Spicy Enchiladas Verdes', '$14', 'Three corn enchiladas with ground beef or shredded chicken in homemade green sauce.', tags=[HOT]),
    d('Quesadilla Asada', '$14', 'Chopped sirloin and cheese, with lettuce, sour cream and pico.'),
    d('Fajita Shrimp Quesadilla', '$15', 'Grilled shrimp, vegetables and cheese, with lettuce and sour cream.'),
    d('Fajitas Style Quesadilla', '$12', 'Steak or chicken with sautéed vegetables, lettuce, sour cream and pico.'),
    d('Tortas Mexicanas', '$14', 'Grilled Mexican sandwich with your meat, lettuce, tomato, onion and avocado. With fries.', kw='sandwich'),
    d('Cheese Quesadilla', '$6', 'Melted cheese in a flour tortilla. Add chicken for a little extra.', tags=[V]),
  ]),
  ('seafood', 'Mariscos', 'Seafood', 'Shrimp, fish and fresh ceviche.', [
    d('Mojarra', '$17', 'Whole fried tilapia or snapper (bone-in), al mojo de ajo (garlic) or a la diabla (very spicy). Rice and tortillas.',
      img='mojarra', alt='Whole fried tilapia topped with crispy garlic, on foil with lime', feature=True, imgcls='plate', kw='fish whole fried tilapia snapper garlic diabla'),
    d('Camarones Platter', '$17', 'Jumbo shrimp your way: al mojo de ajo (garlic) or a la diabla (very spicy).', kw='shrimp camarones garlic diabla'),
    d('Camarones Al Guajillo', '$18', 'Shrimp, chorizo and vegetables in homemade guajillo sauce over creamy grits or white rice.', kw='shrimp grits'),
    d('Camarones Ranchero Platter', '$17', 'Grilled shrimp with tomato, onion, jalapeño and cilantro.', kw='shrimp'),
    d('Aguachile', '$20', 'Fresh shrimp in lime juice with our spicy green salsa.', tags=[HOT], kw='shrimp'),
    d('Ceviche Campechano', '$20', 'Shrimp and octopus marinated in homemade red sauce.', kw='shrimp octopus'),
    d('Shrimp Cocktail', '$15', 'Shrimp in a light tomato sauce with pico, avocado, Valentina and saltines.', kw='coctel camaron'),
    d('Tilapia Con Camarones', '$25', 'Crispy whole tilapia topped with shrimp, with white rice, fries and salad.', kw='fish'),
    d('Tostada De Camarón', '$6', 'Crispy corn tostada with shrimp, mayo, pico, avocado and Valentina.', kw='shrimp'),
  ]),
  ('vegetarian', 'Vegetarian', 'Vegetarian', '', [
    d('Vegetarian Fajitas', '$14', 'Sautéed vegetables with Mexican rice, beans, salad and tortillas.', tags=[V],
      img='grilled-veg', alt='Grilled peppers and vegetables', feature=True, imgcls='wide'),
    d('Veggie Quesadilla', '$12', 'Sautéed vegetables and melted cheese, with lettuce and pico.', tags=[V]),
    d('Spinach Burrito', '$13', 'Refried beans, spinach and vegetables under white cheese sauce.', tags=[V]),
    d('Vegetarian Chimichanga', '$13', 'Sautéed vegetables, fried golden, under white cheese sauce.', tags=[V]),
    d('Vegetarian Burrito', '$11', 'Refried beans and sautéed vegetables with cheese sauce.', tags=[V]),
  ]),
  ('alacarte', 'À La Carte', 'À La Carte', 'Add one to any plate.', [
    d('Beef Taco', '$2.50', 'Crispy corn shell with ground beef, lettuce, cheese and tomato.', kw='taco'),
    d('Chile Relleno with Cheese', '$5', 'Roasted poblano stuffed with cheese, battered and fried.'),
    d('Homemade Tamal with Cheese', '$5', 'Steamed corn masa filled with cheese.', kw='tamales'),
    d('Two Cheese Enchiladas', '$8', 'Corn tortillas with two cheeses in red enchilada sauce.', tags=[V]),
    d('Beef Burrito with Cheese', '$8', 'Ground beef burrito with burrito sauce and melted cheese.'),
    d('Shredded Chicken Burrito with Cheese', '$8', 'Shredded chicken, beans and cheese, with a mild red sauce.'),
    d('Steak Burrito with Cheese', '$10', 'Grilled steak and cheese with red salsa.'),
  ]),
  ('kids', 'Little Amigos', 'Kids', 'For kids. Each comes with Mexican rice, fries or beans, plus a soda.', [
    d('Chicken Tenders', '$8', 'Crispy chicken strips.', kw='kids'),
    d('Cheeseburger', '$8', 'Juicy kids cheeseburger.', kw='kids burger'),
    d('Cheese Quesadilla', '$8', 'Warm tortilla with melted cheese.', tags=[V], kw='kids'),
    d('Crunchy Taco', '$8', 'Crispy corn shell taco.', kw='kids'),
    d('Pizza', '$8', 'Kids pizza.', kw='kids'),
    d('Grilled Cheese', '$8', 'Classic grilled cheese sandwich.', tags=[V], kw='kids'),
    d('Corndog', '$8', 'Corn dog, perfect for little ones.', kw='kids'),
  ]),
  ('desserts', 'Desserts', 'Desserts', '', [
    d('Fried Ice Cream', '$8', 'Vanilla ice cream in a crispy coating, in a cinnamon sugar shell with hot fudge.', kw='dessert'),
    d('Cheesecake Chimichanga', '$8', 'Cheesecake in a pastry tortilla, fried and dusted with cinnamon sugar.', kw='dessert'),
    d('Chocolate or Banana Chimichanga', '$8', 'Fried and topped with whipped cream and chocolate.', kw='dessert'),
  ]),
  ('drinks', 'Drinks', 'Drinks', 'Margaritas and cold beer are poured at the bar.', [
    d('Margaritas & Beer', None, 'House margaritas and Mexican beer, at the restaurant only.', pricetext='At the bar', kw='tequila cerveza alcohol'),
    d('Horchata', '$5', 'Sweet rice and milk drink with cinnamon and vanilla.'),
    d('Jamaica', '$5', 'Chilled hibiscus agua fresca, sweet and tart.', kw='hibiscus agua fresca'),
    d('Piña', '$5', 'Fresh pineapple water with a chamoy and Tajín rim.', kw='pineapple agua fresca pina'),
    d('Mexican Coke', '$4', 'Made with cane sugar, served in the glass bottle.', tags=[POP], kw='coca cola soda'),
    d('Jarritos', '$3', 'Mexican soda: mandarin, tamarind, pineapple, lime or grapefruit.', kw='soda'),
    d('Pepsi Products', '$3.25', 'Pepsi, Diet Pepsi, Starry and more.', kw='soda'),
    d('Ice Teas', '$3.25', 'Fresh-brewed iced tea.', kw='tea'),
  ]),
]
