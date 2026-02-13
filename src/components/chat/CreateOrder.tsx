import React, { useEffect, useState } from "react";
import { Label } from "../ui/label";
// import Fuse from "fuse.js";
import { Button } from "../ui/button";
import { Loader2 } from "lucide-react";
import {
  authService,
  CreateOrderRequest,
  orderService,
  productService,
} from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const jours = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];
function CreateOrder(props) {
  const { toast } = useToast();

  const [products, setProducts] = useState([]);
  const [zones, setZones] = useState([]);
  const [zone, setZone] = useState("");
  const [orderDialogOpen, setOrderDialogOpen] = useState(props.orderDialogOpen);
  const [show, setShow] = useState(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [orderItems, setOrderItems] = useState([]);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [deliveryDate, setDeliveryDate] = useState(() => {
    // Date du jour par défaut au format YYYY-MM-DD
    const today = checkDay(jours[new Date().getDay() - 1]);
    return today.activeDay;
  });
  const [orderTotal, setOrderTotal] = useState(0); // Total éditable (hors frais de livraison)
  const [productSearchQuery, setProductSearchQuery] = useState(""); // Recherche de produits
  const [clientPhone, setClientPhone] = useState("");
  const [secondPhone, setSecondPhone] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [clientName, setClientName] = useState("");
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [currentOrder, setCurrentOrder] = useState(props.currentOrder);
  const [orderType, setOrderType] = useState("order");

  const getZones = async () => {
    try {
      const zos = await orderService.getZones();
      setZones(zos.data || []);
    } catch (error) {
      console.error("Erreur lors du chargement des produits:", error);
    }
  };

  const getProducts = async () => {
    // Charger les produits
    const account = getActiveAccount();
    if (account && account.shops && account.shops.length > 0) {
      setIsLoadingProducts(true);
      try {
        const productResponse = await productService.getProducts(
          account.shops,
          false
        );
        const allProducts = productResponse.data?.map((p) => ({
          ...p,
          price: parseInt(p.min_price || "0"),
        }));
        setProducts(allProducts || []);
      } catch (error) {
        console.error("Erreur lors du chargement des produits:", error);
      } finally {
        setIsLoadingProducts(false);
      }
    }
  };

  const getActiveAccount = () => {
    const user = authService.getUser();
    if (!user || !user.accounts || user.accounts.length === 0) {
      return null;
    }
    const activeAccountId = localStorage.getItem("activeWhatsAppAccount");
    const activeAccount =
      user.accounts.find((acc) => acc._id === activeAccountId) ||
      user.accounts.find((acc) => acc.active) ||
      user.accounts[0];
    return activeAccount;
  };

  useEffect(() => {
    if (!products.length) {
      getProducts();
    }
    if (!zones.length) {
      getZones();
    }
  }, []);

  React.useEffect(() => {
    setOrderDialogOpen(props.orderDialogOpen);
  }, [props.orderDialogOpen]);

  const handleViewOrder = async () => {
    try {
      const order = props.currentOrder;
      setCurrentOrder(order);

      // Pré-remplir les champs avec les données de la commande
      setClientPhone(order.clientPhone || "");
      setSecondPhone(order.secondPhone || "");
      setOrderNote(order.orderNote || "");
      setClientName(order.clientName || "");
      setDeliveryAddress(order.deliveryAddress || "");
      setDeliveryFee(order.deliveryFee > 0 ? order.deliveryFee : 0);
      setZone(order.zone || "");

      // Date de livraison : utiliser celle de la commande ou la date du jour par défaut
      if (order.deliveryDay) {
        setDeliveryDate(order.deliveryDay); // Extraire seulement la date (YYYY-MM-DD)
      } else {
        const today = new Date();
        setDeliveryDate(today.toISOString());
      }
      // Calculer le sous-total (total - frais de livraison)
      const subtotal = order.total - (order.deliveryFee || 0);
      setOrderTotal(subtotal);

      // Convertir les items de la commande
      const productsInfo = JSON.parse(order?.productsInfo || "[]");
      const items = productsInfo.map((item) => ({
        product: item.productId,
        quantity: item.quantity,
        price: item.price,
        name: item.name,
      }));
      setOrderItems(items);

      setOrderDialogOpen(true);
    } catch (error) {
      console.log("Error", error);
    }
  };

  // Fonction pour créer une commande
  // Fonction pour créer une commande
  const handleCreateOrder = async () => {
    if (orderTotal <= 0) {
      toast({
        title: "Erreur",
        description: "Le montant total doit être supérieur à 0",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingOrder(true);
    try {
      const total = orderTotal + deliveryFee;

      // Récupérer le compte actif
      const account = getActiveAccount();
      if (!account || !account._id) {
        toast({
          title: "Erreur",
          description: "Aucun compte WhatsApp actif trouvé",
          variant: "destructive",
        });
        setIsCreatingOrder(false);
        return;
      }

      // Formater les informations des produits en tableau stringifié
      const productsInfo = orderItems.map((item) => {
        const product = products.find((p) => p._id === item.product);
        return {
          productId: item.product,
          productName: product?.name || "Produit inconnu",
          quantity: item.quantity,
          price: item.price,
          total: item.price * item.quantity,
          code: item.code || product.code,
        };
      });
      const productsInfoString = JSON.stringify(productsInfo);

      const orderData: CreateOrderRequest = {
        account: account._id,
        items: orderItems,
        productsInfo: productsInfoString,
        total,
        deliveryAddress: deliveryAddress || undefined,
        deliveryFee: deliveryFee || undefined,
        clientPhone: clientPhone || undefined,
        secondPhone,
        clientName: clientName || undefined,
        deliveryDate: deliveryDate || undefined,
        orderNote,
        zone,
        orderType,
        canal: account?.canal
      };

      const response = await orderService.createOrder(orderData);

      toast({
        title: "Succès",
        description: "Commande créée et envoyée avec succès",
      });

      // Notifier la création de la commande pour incrémenter le compteur
      if (props.onOrderCreated) {
        props.onOrderCreated();
      }

      setOrderDialogOpen(false);
      props.onOpenChange(false);

      resetOrderForm();
    } catch (error) {
      toast({
        title: "Erreur",
        description:
          error instanceof Error
            ? error.message
            : "Impossible de créer la commande",
        variant: "destructive",
      });
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const resetOrderForm = () => {
    setOrderItems([]);
    setDeliveryAddress("");
    setDeliveryFee(0);
    // Réinitialiser à la date du jour
    setOrderTotal(0);
    setProductSearchQuery("");
    setClientPhone("");
    setOrderNote("");
    setSecondPhone("");
    setClientName("");
    setCurrentOrder(null);
  };

  return (
    <Dialog
      open={orderDialogOpen}
      onOpenChange={() => {
        setOrderDialogOpen(false);
        props.onOpenChange(false);
      }}
    >
      <DialogContent
        className={`max-w-2xl ${
          props.isMobile ? "max-h-[95vh]" : "h-[90vh]"
        } overflow-y-auto`}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {currentOrder ? "Modifier la commande" : "Créer une commande"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Informations client */}
          <div className="flex  items-center gap-2">
            <div className="space-y-2 w-6/12">
              <Label>Adresse de livraison</Label>
              <Input
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Adresse de livraison"
              />
            </div>
            <div className="space-y-2 w-6/12">
              <Label>Zone</Label>

              <Select
                onValueChange={(value) => {
                  setZone(value);
                }}
                value={zone}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner la zone" />
                </SelectTrigger>
                <SelectContent className="w-full">
                  {zones.map((res) => (
                    <SelectItem value={res._id} key={res._id}>
                      {res.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Liste des produits */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Produits</Label>
            </div>

            {/* Recherche de produits */}
            <Input
              placeholder="Rechercher un produit..."
              value={productSearchQuery}
              onChange={(e) => setProductSearchQuery(e.target.value)}
              className="mb-2"
            />

            {isLoadingProducts ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {products
                  .filter((product) =>
                    product.name
                      ?.toLowerCase()
                      .includes(productSearchQuery?.toLowerCase())
                  )
                  .sort(
                    (a, b) =>
                      (orderItems.find((v) => v.product == b._id)?.quantity ??
                        0) -
                      (orderItems.find((v) => v.product == a._id)?.quantity ??
                        0)
                  )
                  .slice(0, show ? 1000 : 1)
                  .map((product) => {
                    const existingItem = orderItems.find(
                      (item) => item.product === product._id
                    );
                    const quantity = existingItem?.quantity || 0;

                    return (
                      <div
                        key={product._id}
                        className="flex items-center justify-between p-2 border rounded"
                      >
                        <div className="flex-1">
                          <p className="font-medium">{product.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {product.price || 0} FCFA
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              if (quantity > 0) {
                                setOrderItems((prev) =>
                                  prev
                                    .map((item) =>
                                      item.product === product._id
                                        ? { ...item, quantity: quantity - 1 }
                                        : item
                                    )
                                    .filter((item) => item.quantity > 0)
                                );
                                // Mettre à jour le total automatiquement
                                setOrderTotal((prev) =>
                                  Math.max(0, prev - (product.price || 0))
                                );
                              }
                            }}
                          >
                            -
                          </Button>
                          <span className="w-8 text-center">{quantity}</span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              if (existingItem) {
                                setOrderItems((prev) =>
                                  prev.map((item) =>
                                    item.product === product._id
                                      ? { ...item, quantity: quantity + 1 }
                                      : item
                                  )
                                );
                                // Mettre à jour le total automatiquement
                                setOrderTotal(
                                  (prev) => prev + (product.price || 0)
                                );
                              } else {
                                setOrderItems((prev) => [
                                  ...prev,
                                  {
                                    product: product._id,
                                    quantity: 1,
                                    price: product.price || 0,
                                    code: product.code,
                                  },
                                ]);
                                // Mettre à jour le total automatiquement
                                setOrderTotal(
                                  (prev) => prev + (product.price || 0)
                                );
                              }
                            }}
                          >
                            +
                          </Button>
                          <div className="w-[80px]">
                            <Select
                              key={product._id}
                              onValueChange={(value) => {
                                if (existingItem) {
                                  setOrderItems((prev) =>
                                    prev.map((item) =>
                                      item.product === product._id
                                        ? {
                                            ...item,
                                            price:
                                              product.responses?.find(
                                                (v) => v.code == value
                                              )?.price ||
                                              product.price ||
                                              0,
                                            code: value,
                                          }
                                        : item
                                    )
                                  );
                                } else {
                                  setOrderItems((prev) => [
                                    ...prev,
                                    {
                                      product: product._id,
                                      quantity: 0,
                                      code: value,
                                      price:
                                        product.responses?.find(
                                          (v) => v.code == value
                                        )?.price ||
                                        product.price ||
                                        0,
                                    },
                                  ]);
                                }
                              }}
                              defaultValue={product.code}
                              value={
                                orderItems.find(
                                  (item) => item.product == product._id
                                )?.code
                              }
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Sélectionner le code" />
                              </SelectTrigger>
                              <SelectContent className="w-full">
                                {product.code && (
                                  <SelectItem
                                    value={product.code}
                                    key={product.code}
                                  >
                                    {product.code}
                                  </SelectItem>
                                )}
                                {product.responses
                                  ?.filter(
                                    (v) => v.code && v.code != product.code
                                  )
                                  .map((res) => (
                                    <SelectItem value={res.code} key={res.code}>
                                      {res.code}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
            <Button
              variant="outline"
              size="icon"
              className="h-5 w-5"
              onClick={() => {
                setShow(!show);
              }}
            >
              {!show ? "+" : "-"}
            </Button>
          </div>

          <div className="flex  items-center gap-2">
            <div className="space-y-2 w-6/12">
              <Label>Numéro Principal</Label>
              <Input
                value={secondPhone}
                onChange={(e) => setSecondPhone(e.target.value)}
                placeholder="06 12 34 56 78"
              />
            </div>
            <div className="space-y-2 w-6/12">
              <Label>Numéro sécondaire</Label>

              <Input
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="06 12 34 56 78"
              />
            </div>
          </div>

          <div className="flex  items-center gap-2">
            <div className="space-y-2 w-6/12">
              <Label>Jour de livraison</Label>

              <Select
                onValueChange={(value) => setDeliveryDate(value)}
                value={deliveryDate}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un jour" />
                </SelectTrigger>
                <SelectContent className="w-full">
                  {jours.map((jour) => (
                    <SelectItem value={jour} key={jour}>
                      {(checkDay(jour).hour > 17 || checkDay(jour).hour < 6) &&
                      checkDay(jour).activeDay?.toLowerCase() ===
                        jour.toLocaleLowerCase()
                        ? "Demain"
                        : jour}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 w-6/12 ">
              <Label>Type de commande</Label>
              <Select
                onValueChange={(value) => setOrderType(value)}
                value={orderType}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner le type" />
                </SelectTrigger>
                <SelectContent className="w-full">
                  <SelectItem value={"order"}>Livraison</SelectItem>
                  <SelectItem value={"rechange"}>Echange</SelectItem>
                  <SelectItem value={"urgent"}>Urgence</SelectItem>

                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Note complementaire</Label>
            <Input
              type="text"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Ex: Urgent..."
            />
          </div>

          {/* Total */}
          <div className="border-t pt-4 space-y-2">
            <div className="flex justify-between items-center">
              <Label>TOTAL:</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={orderTotal || ""}
                  onChange={(e) => setOrderTotal(parseInt(e.target.value) || 0)}
                  className="w-50 text-left font-semibold"
                  placeholder="0"
                />
                <span className="text-sm">FCFA</span>
              </div>
            </div>
            {/* <div className="flex justify-between items-center">
                   <span className="text-sm text-muted-foreground">
                     Frais de livraison:
                   </span>
                   <span className="text-sm">{deliveryFee} FCFA</span>
                 </div>
                 <div className="flex justify-between items-center border-t pt-2">
                   <span className="font-semibold">Total:</span>
                   <span className="font-bold text-lg">
                     {orderTotal + deliveryFee} FCFA
                   </span>
                 </div> */}
          </div>
        </div>

        <Button
          onClick={handleCreateOrder}
          disabled={
            zone === "" ||
            isCreatingOrder ||
            orderItems.filter((v) => v.quantity > 0).length == 0
            // (orderTotal <= 0 && (!orderNote.trim()))
          }
        >
          {isCreatingOrder ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {currentOrder ? "Modification..." : "Création..."}
            </>
          ) : currentOrder ? (
            "Modifier"
          ) : (
            "Valider"
          )}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export const checkDay = (day) => {
  const days = [
    "Dimanche",
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
  ];

  const now = new Date();
  const currentIndex = now.getDay(); // Jour réel du calendrier
  const hour = now.getHours();
  // ---- Déterminer le jour actif selon ta logique ----
  let activeIndex;

  if (hour >= 6 && hour < 18) {
    // De 6h à 20h → jour normal
    activeIndex = currentIndex;
  } else {
    // De 20h à 6h → demain (mais selon TA logique, pas le calendrier)
    // Demain = le jour suivant du calendrier
    const calendarTomorrow = (currentIndex + 1) % 7;

    // MAIS entre minuit et 6h → demain = le même jour qu’hier appelait “demain”
    if (hour < 6) {
      // On utilise le currentIndex comme "demain"
      activeIndex = currentIndex;
    } else {
      // On est entre 20h et minuit → demain = demain du calendrier
      activeIndex = calendarTomorrow;
    }
  }

  const activeDay = days[activeIndex];

  // Jour passé en paramètre correspond-il au jour actif ?
  const isToday =
    activeDay?.toLowerCase() === day?.toLowerCase() && hour >= 6 && hour < 18;

  return {
    result: isToday,
    activeDay, // le jour considéré comme "aujourd'hui" selon TA logique
    hour,
  };
};

export default CreateOrder;
