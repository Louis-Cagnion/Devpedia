let f c =                        (* c : un booléen, vrai (true) ou faux (false) *)
  if c then print_string "a"     (* print_string affiche sans passer à la ligne *)
  else print_string "b";         (* le ; ferme le if *)
  print_string "d"               (* toujours exécuté : f true affiche ad, f false bd *)

let g c =
  if c then print_string "a"
  else (print_string "b";        (* les parenthèses gardent les deux dans le else *)
        print_string "d")        (* g true affiche seulement a *)

let h c =
  if c then print_string "a"
  else
    let x = "b" in               (* let ... in prend tout ce qui le suit, ; compris *)
    print_string x;
    print_string "d"             (* dans le else : h true affiche seulement a *)
