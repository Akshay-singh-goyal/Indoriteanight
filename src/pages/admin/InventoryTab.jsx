import React from 'react';
import {
  Box,
  Paper,
  Tabs,
  Tab,
  Typography,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from '@mui/material';
import { Add } from '@mui/icons-material';

export default function InventoryTab({
  invSubTab,
  setInvSubTab,
  ingredients,
  suppliers,
  products,
  recipes,
  purchases,
  ingredientForm,
  setIngredientForm,
  purchaseForm,
  setPurchaseForm,
  adjustForm,
  setAdjustForm,
  recipeForm,
  setRecipeForm,
  erpApi,
  showToast,
  fetchAllData,
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Paper className="ck-card" sx={{ px: 2 }}>
        <Tabs value={invSubTab} onChange={(_, v) => setInvSubTab(v)}>
          <Tab label="Ingredients & Stock" />
          <Tab label="Recipes (Auto Stock Deduction)" />
          <Tab label="Purchase History" />
        </Tabs>
      </Paper>

      {invSubTab === 0 && (
        <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
            <Paper
              component="form"
              className="ck-card"
              sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.createIngredient({
                  ...ingredientForm,
                  currentStock: Number(ingredientForm.currentStock) || 0,
                  minStockThreshold: Number(ingredientForm.minStockThreshold) || 0,
                  costPerUnit: Number(ingredientForm.costPerUnit) || 0,
                });
                setIngredientForm({
                  name: '',
                  category: 'Vegetables',
                  unit: 'g',
                  currentStock: '',
                  minStockThreshold: '',
                  costPerUnit: '',
                  expiryDate: '',
                });
                showToast('success', 'Ingredient added.');
                fetchAllData(true);
              }}
            >
              <Typography variant="subtitle2" fontWeight={700}>
                Add Raw Ingredient
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <TextField
                  size="small"
                  required
                  label="Name (Rice, Milk...)"
                  value={ingredientForm.name}
                  onChange={(e) => setIngredientForm({ ...ingredientForm, name: e.target.value })}
                />
                <TextField
                  size="small"
                  label="Category"
                  value={ingredientForm.category}
                  onChange={(e) =>
                    setIngredientForm({ ...ingredientForm, category: e.target.value })
                  }
                />
                <TextField
                  size="small"
                  label="Unit (g, ml, pcs)"
                  value={ingredientForm.unit}
                  onChange={(e) => setIngredientForm({ ...ingredientForm, unit: e.target.value })}
                />
                <TextField
                  size="small"
                  type="number"
                  label="Opening Stock"
                  value={ingredientForm.currentStock}
                  onChange={(e) =>
                    setIngredientForm({ ...ingredientForm, currentStock: e.target.value })
                  }
                />
                <TextField
                  size="small"
                  type="number"
                  label="Min Alert Level"
                  value={ingredientForm.minStockThreshold}
                  onChange={(e) =>
                    setIngredientForm({ ...ingredientForm, minStockThreshold: e.target.value })
                  }
                />
                <TextField
                  size="small"
                  type="number"
                  step="0.01"
                  label="Cost / Unit (₹)"
                  value={ingredientForm.costPerUnit}
                  onChange={(e) =>
                    setIngredientForm({ ...ingredientForm, costPerUnit: e.target.value })
                  }
                />
              </Box>
              <Button type="submit" variant="contained" size="small" startIcon={<Add />}>
                Save Ingredient
              </Button>
            </Paper>

            <Paper
              component="form"
              className="ck-card"
              sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
              onSubmit={async (e) => {
                e.preventDefault();
                await erpApi.purchaseStock({
                  ...purchaseForm,
                  quantity: Number(purchaseForm.quantity),
                  totalCost: Number(purchaseForm.totalCost),
                });
                setPurchaseForm({
                  ingredientId: '',
                  supplierId: '',
                  quantity: '',
                  totalCost: '',
                  invoiceNo: '',
                });
                showToast('success', 'Stock purchased & inventory updated.');
                fetchAllData(true);
              }}
            >
              <Typography variant="subtitle2" fontWeight={700}>
                Purchase Stock from Supplier
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <FormControl size="small" required>
                  <InputLabel>Ingredient</InputLabel>
                  <Select
                    label="Ingredient"
                    value={purchaseForm.ingredientId}
                    onChange={(e) =>
                      setPurchaseForm({ ...purchaseForm, ingredientId: e.target.value })
                    }
                  >
                    {ingredients.map((i) => (
                      <MenuItem key={i._id} value={i._id}>
                        {i.name} ({i.unit})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small">
                  <InputLabel>Supplier</InputLabel>
                  <Select
                    label="Supplier"
                    value={purchaseForm.supplierId}
                    onChange={(e) =>
                      setPurchaseForm({ ...purchaseForm, supplierId: e.target.value })
                    }
                  >
                    <MenuItem value="">Direct Market</MenuItem>
                    {suppliers.map((s) => (
                      <MenuItem key={s._id} value={s._id}>
                        {s.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  required
                  type="number"
                  label="Quantity Added"
                  value={purchaseForm.quantity}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })}
                />
                <TextField
                  size="small"
                  required
                  type="number"
                  label="Total Bill (₹)"
                  value={purchaseForm.totalCost}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, totalCost: e.target.value })}
                />
              </Box>
              <Button type="submit" variant="contained" color="secondary" size="small">
                Record Stock Purchase
              </Button>
            </Paper>
          </Box>

          <Paper
            component="form"
            className="ck-card"
            sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
            onSubmit={async (e) => {
              e.preventDefault();
              await erpApi.adjustStock({
                ...adjustForm,
                quantity: Number(adjustForm.quantity),
              });
              setAdjustForm({ ingredientId: '', type: 'Wastage', quantity: '', reason: '' });
              showToast('success', 'Stock adjustment / wastage recorded.');
              fetchAllData(true);
            }}
          >
            <Typography variant="subtitle2" fontWeight={700} sx={{ mr: 1 }}>
              Wastage / Adjustment:
            </Typography>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Ingredient</InputLabel>
              <Select
                required
                label="Ingredient"
                value={adjustForm.ingredientId}
                onChange={(e) => setAdjustForm({ ...adjustForm, ingredientId: e.target.value })}
              >
                {ingredients.map((i) => (
                  <MenuItem key={i._id} value={i._id}>
                    {i.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Select
              size="small"
              value={adjustForm.type}
              onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}
            >
              <MenuItem value="Wastage">Wastage (-)</MenuItem>
              <MenuItem value="Adjustment">Manual Adj (-)</MenuItem>
            </Select>
            <TextField
              size="small"
              required
              type="number"
              label="Qty"
              sx={{ width: 100 }}
              value={adjustForm.quantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
            />
            <TextField
              size="small"
              label="Reason"
              sx={{ minWidth: 180 }}
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
            />
            <Button type="submit" size="small" variant="outlined" color="error">
              Apply
            </Button>
          </Paper>

          <TableContainer component={Paper} className="ck-card">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Ingredient</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Current Stock</TableCell>
                  <TableCell>Min Alert</TableCell>
                  <TableCell>Wastage</TableCell>
                  <TableCell>Valuation</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {ingredients.map((ing) => {
                  const low = Number(ing.currentStock) <= Number(ing.minStockThreshold);
                  return (
                    <TableRow key={ing._id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{ing.name}</TableCell>
                      <TableCell>{ing.category}</TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          fontWeight={700}
                          color={low ? 'error.main' : 'success.main'}
                        >
                          {ing.currentStock} {ing.unit}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {ing.minStockThreshold} {ing.unit}
                      </TableCell>
                      <TableCell>
                        {ing.wastageQty || 0} {ing.unit}
                      </TableCell>
                      <TableCell>
                        ₹{Math.round(Number(ing.currentStock || 0) * Number(ing.costPerUnit || 0))}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {invSubTab === 1 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1.2fr' }, gap: 2 }}>
          <Paper
            component="form"
            className="ck-card"
            sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await erpApi.saveRecipe({
                productId: recipeForm.productId,
                ingredients: recipeForm.lines
                  .filter((l) => l.ingredientId && Number(l.quantityPerServing) > 0)
                  .map((l) => ({
                    ingredientId: l.ingredientId,
                    quantityPerServing: Number(l.quantityPerServing),
                  })),
              });
              showToast('success', 'Recipe saved. Completing orders will auto-deduct these ingredients.');
              fetchAllData(true);
            }}
          >
            <Typography variant="subtitle2" fontWeight={700}>
              Link Dish Recipe to Ingredients
            </Typography>
            <FormControl size="small" required>
              <InputLabel>Food Item</InputLabel>
              <Select
                label="Food Item"
                value={recipeForm.productId}
                onChange={(e) => setRecipeForm({ ...recipeForm, productId: e.target.value })}
              >
                {products.map((p) => (
                  <MenuItem key={p._id} value={p._id}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {recipeForm.lines.map((line, idx) => (
              <Box key={idx} sx={{ display: 'flex', gap: 1 }}>
                <FormControl size="small" fullWidth>
                  <InputLabel>Ingredient</InputLabel>
                  <Select
                    label="Ingredient"
                    value={line.ingredientId}
                    onChange={(e) => {
                      const copy = [...recipeForm.lines];
                      copy[idx].ingredientId = e.target.value;
                      setRecipeForm({ ...recipeForm, lines: copy });
                    }}
                  >
                    {ingredients.map((i) => (
                      <MenuItem key={i._id} value={i._id}>
                        {i.name} ({i.unit})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  type="number"
                  label="Qty/Serving"
                  sx={{ width: 130 }}
                  value={line.quantityPerServing}
                  onChange={(e) => {
                    const copy = [...recipeForm.lines];
                    copy[idx].quantityPerServing = e.target.value;
                    setRecipeForm({ ...recipeForm, lines: copy });
                  }}
                />
              </Box>
            ))}

            <Button
              size="small"
              variant="text"
              onClick={() =>
                setRecipeForm((r) => ({
                  ...r,
                  lines: [...r.lines, { ingredientId: '', quantityPerServing: '' }],
                }))
              }
            >
              + Add Another Ingredient Line
            </Button>
            <Button type="submit" variant="contained" size="small">
              Save Recipe
            </Button>
          </Paper>

          <Paper className="ck-card" sx={{ p: 2 }}>
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
              Configured Recipes
            </Typography>
            {recipes.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No recipes linked yet.
              </Typography>
            ) : (
              recipes.map((r) => (
                <Box key={r._id} sx={{ py: 1, borderBottom: '1px solid #f3f4f6' }}>
                  <Typography variant="body2" fontWeight={700}>
                    {r.productName || r.productId}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {(r.ingredients || [])
                      .map((x) => `${x.ingredientName || x.ingredientId}: ${x.quantityPerServing}`)
                      .join(' • ')}
                  </Typography>
                </Box>
              ))
            )}
          </Paper>
        </Box>
      )}

      {invSubTab === 2 && (
        <TableContainer component={Paper} className="ck-card">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Ingredient</TableCell>
                <TableCell>Supplier</TableCell>
                <TableCell>Quantity</TableCell>
                <TableCell>Cost (₹)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {purchases.map((pur) => (
                <TableRow key={pur._id}>
                  <TableCell>
                    {pur.createdAt ? new Date(pur.createdAt).toLocaleDateString() : '—'}
                  </TableCell>
                  <TableCell>{pur.ingredientName || pur.ingredientId}</TableCell>
                  <TableCell>{pur.supplierName || 'Direct'}</TableCell>
                  <TableCell>{pur.quantity}</TableCell>
                  <TableCell>₹{pur.totalCost}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}