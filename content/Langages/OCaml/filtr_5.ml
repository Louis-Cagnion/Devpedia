type commande =
  | Ajouter of string                  (* un nom *)
  | Permuter of string * string        (* deux noms *)
  | Retirer of string                  (* un nom *)
