let aire_incomplete forme =
  match forme with
  | Cercle rayon -> Float.pi *. rayon *. rayon
  | Rectangle (largeur, hauteur) -> largeur *. hauteur
  (* Warning 8: ce filtrage n'est pas exhaustif -- le cas Triangle n'est pas couvert *)
