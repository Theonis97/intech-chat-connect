import { useState, useMemo, useEffect } from "react";
import { Search, Loader2, Package } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { productService, Product } from "@/services/api";
import Fuse from "fuse.js";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";

interface CatalogPickerProps {
  shopIds: string[];
  onProductSelect: (product: Product) => void;
  onSendAllCatalog: (products: Product[]) => void;
}

const CatalogPicker = ({
  shopIds,
  onProductSelect,
  onSendAllCatalog,
}: CatalogPickerProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("catalog");

  // Charger les produits du catalogue
  useEffect(() => {
    const loadCatalogProducts = async () => {
      if (!shopIds || shopIds.length === 0  || products.length) return;

      setIsLoading(true);
      try {
        const response = await productService.getProducts(shopIds, true);
        setProducts(response.data || []);
      } catch (error) {
        console.error("Erreur lors du chargement du catalogue:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadCatalogProducts();
  }, [shopIds]);

  // Filtrer les produits selon la recherche
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;

    const fuse = new Fuse(products, {
      keys: ["name", "description", "code"],
      threshold: 0.3,
    });

    const results = fuse.search(searchQuery);
    return results.map((result) => result.item);
  }, [searchQuery, products]);

  const handleProductClick = (product: Product) => {
    onProductSelect(product);
  };

  const handleSendAll = () => {
    if (products.length > 0) {
      onSendAllCatalog(products);
    }
  };

  return (
    <div className="w-full bg-background">
      {/* <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="px-3 pt-2 border-b border-border">
          <TabsList className="grid w-full grid-cols-3 bg-transparent">
            <TabsTrigger
              value="catalog"
              className="text-sm data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:shadow-none rounded-none"
            >
              Catalogue
            </TabsTrigger>
          </TabsList>
        </div>
      </Tabs> */}
      {/* Barre de recherche */}
      <div className="px-3 py-2 border-b border-border">
        <h2 className="text-sm font-medium">Catalogue</h2>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un produit"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-muted"
          />
        </div>
      </div>

      {/* Liste des produits */}
      <div className="h-[280px] overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-4">
            <Package className="h-12 w-12 mb-2 opacity-50" />
            <p className="text-sm text-center">
              {searchQuery.trim()
                ? "Aucun produit trouvé"
                : "Aucun produit dans le catalogue"}
            </p>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {filteredProducts.map((product) => (
              <button
                key={product._id}
                onClick={() => handleProductClick(product)}
                className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-accent transition-colors text-left border border-border"
              >
                {product.responses && product.responses.length > 0 && product.responses.find((v)=>v.image)?.image ? (
                  <img
                    src={product.responses.find((v)=>v.image)?.image}
                    alt={product.name}
                    className="w-16 h-16 object-cover rounded-lg flex-shrink-0"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <div className="w-16 h-16 bg-muted rounded-lg flex items-center justify-center flex-shrink-0">
                    <Package className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">
                    {product.name + (product.code ? ` (${product.code})` : "")}
                  </div>
                  {product.description && (
                    <div className="text-xs text-muted-foreground line-clamp-2 mt-1">
                      {product.description}
                    </div>
                  )}
                  <div className="text-sm font-semibold text-primary mt-1">
                    {product.min_price
                      ? `${parseInt(product.min_price)} FCFA`
                      : "Prix non disponible"}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bouton pour envoyer tout le catalogue */}
      {products.length > 0 && (
        <div className="px-3 py-2 border-t border-border bg-background">
          <Button
            onClick={handleSendAll}
            className="w-full"
            variant="default"
            size="sm"
          >
            Envoyer tout le catalogue ({products.length} produit
            {products.length > 1 ? "s" : ""})
          </Button>
        </div>
      )}
    </div>
  );
};

export default CatalogPicker;
