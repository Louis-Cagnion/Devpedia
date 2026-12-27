type couleur = Rouge | Vert | Orange

let code =
  match Orange with     (* avertissement 8 à la compilation : Orange n'est pas traité *)
  | Rouge -> 1
  | Vert -> 2           (* à l'exécution : Match_failure, qui arrête le programme *)
