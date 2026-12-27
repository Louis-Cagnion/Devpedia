let trouver_utilisateur id =
  if id = 42 then Some "Alice" else None

match trouver_utilisateur 42 with
| Some nom -> print_endline nom
| None -> print_endline "Utilisateur introuvable"
