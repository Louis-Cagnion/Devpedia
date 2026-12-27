let aire forme =
  match forme with
  | Cercle rayon -> Float.pi *. rayon *. rayon
  | Rectangle (largeur, hauteur) -> largeur *. hauteur
  | Triangle (a, b, c) ->
      let s = (a +. b +. c) /. 2.0 in
      sqrt (s *. (s -. a) *. (s -. b) *. (s -. c))
