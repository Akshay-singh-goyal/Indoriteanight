import React from 'react';
import {
  Box,
  Paper,
  Button,
  TextField,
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
  Typography,
  Switch,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
} from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';

export default function MenuManagementTab({
  categories,
  products,
  newCategoryName,
  setNewCategoryName,
  bulkCategory,
  setBulkCategory,
  bulkPricePct,
  setBulkPricePct,
  openProductModal,
  productModal,
  setProductModal,
  handleSaveProduct,
  erpApi,
  showToast,
  fetchAllData,
  setConfirmState,
}) {
  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Paper
          className="ck-card"
          sx={{
            p: 2,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1.5,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Add />}
              onClick={() => openProductModal(null)}
            >
              Add Food Item
            </Button>
            <TextField
              size="small"
              placeholder="New Category Name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
            />
            <Button
              variant="outlined"
              onClick={async () => {
                if (!newCategoryName.trim()) return;
                await erpApi.createCategory({ name: newCategoryName.trim() });
                setNewCategoryName('');
                showToast('success', 'Category added.');
                fetchAllData(true);
              }}
            >
              + Category
            </Button>
          </Box>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel>Bulk Scope</InputLabel>
              <Select
                label="Bulk Scope"
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
              >
                <MenuItem value="All">All Items</MenuItem>
                {categories.map((c) => (
                  <MenuItem key={c._id} value={c.name}>
                    {c.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              type="number"
              label="Price %"
              sx={{ width: 95 }}
              value={bulkPricePct}
              onChange={(e) => setBulkPricePct(e.target.value)}
            />
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              onClick={async () => {
                await erpApi.bulkUpdatePrices({
                  category: bulkCategory,
                  percentChange: Number(bulkPricePct),
                });
                showToast('success', `Updated prices by ${bulkPricePct}%.`);
                fetchAllData(true);
              }}
            >
              Bulk Price
            </Button>
          </Box>
        </Paper>

        <TableContainer component={Paper} className="ck-card">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Dish &amp; SKU</TableCell>
                <TableCell>Category &amp; Slots</TableCell>
                <TableCell>Pricing &amp; Margin</TableCell>
                <TableCell>Prep &amp; Stock</TableCell>
                <TableCell>Availability</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {products.map((p) => {
                const price = Number(p.price || 0);
                const cost = Number(p.foodCost || 0);
                const marginPct = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;
                return (
                  <TableRow key={p._id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        {p.name} {p.isCombo ? '(Combo)' : ''}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {p.isVeg !== false ? 'Veg' : 'Non-Veg'} • SKU: {p.sku || '—'} •{' '}
                        {p.portionSize}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{p.category}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {(p.mealSlots || []).join(', ')} ({p.startTime}–{p.endTime})
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        ₹{price}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Cost ₹{cost} • Margin {marginPct}%
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {p.prepTimeMins}m • Qty: {p.stockQty}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Switch
                        size="small"
                        checked={p.inStock !== false}
                        onChange={async () => {
                          await erpApi.updateProduct(p._id, { inStock: p.inStock === false });
                          fetchAllData(true);
                        }}
                      />
                      <Typography variant="caption" sx={{ ml: 0.5 }}>
                        {p.inStock !== false ? 'In Stock' : 'Out'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => openProductModal(p)}>
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: 'Delete Food Item?',
                            message: `Remove "${p.name}" from menu?`,
                            onConfirm: async () => {
                              await erpApi.deleteProduct(p._id);
                              setConfirmState((s) => ({ ...s, open: false }));
                              fetchAllData(true);
                            },
                          })
                        }
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* Add / Edit Food Item Modal */}
      <Dialog
        open={productModal.open}
        onClose={() => setProductModal((p) => ({ ...p, open: false }))}
        maxWidth="md"
        fullWidth
      >
        <form onSubmit={handleSaveProduct}>
          <DialogTitle sx={{ fontWeight: 800 }}>
            {productModal.editingId ? 'Edit Food Item' : 'Add New Food Item'}
          </DialogTitle>
          <DialogContent
            dividers
            sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}
          >
            <TextField
              size="small"
              required
              label="Food Name"
              value={productModal.name}
              onChange={(e) => setProductModal({ ...productModal, name: e.target.value })}
            />
            <FormControl size="small">
              <InputLabel>Category</InputLabel>
              <Select
                label="Category"
                value={productModal.category}
                onChange={(e) => setProductModal({ ...productModal, category: e.target.value })}
              >
                {categories.map((c) => (
                  <MenuItem key={c._id} value={c.name}>
                    {c.name}
                  </MenuItem>
                ))}
                {!categories.some((c) => c.name === productModal.category) && (
                  <MenuItem value={productModal.category}>{productModal.category}</MenuItem>
                )}
              </Select>
            </FormControl>
            <TextField
              size="small"
              type="number"
              required
              label="Selling Price (₹)"
              value={productModal.price}
              onChange={(e) => setProductModal({ ...productModal, price: e.target.value })}
            />
            <TextField
              size="small"
              type="number"
              label="Original Price (₹)"
              value={productModal.originalPrice}
              onChange={(e) => setProductModal({ ...productModal, originalPrice: e.target.value })}
            />
            <TextField
              size="small"
              type="number"
              label="Food Cost (₹)"
              value={productModal.foodCost}
              onChange={(e) => setProductModal({ ...productModal, foodCost: e.target.value })}
            />
            <TextField
              size="small"
              type="number"
              label="Prep Time (mins)"
              value={productModal.prepTimeMins}
              onChange={(e) => setProductModal({ ...productModal, prepTimeMins: e.target.value })}
            />
            <TextField
              size="small"
              label="Portion Size"
              value={productModal.portionSize}
              onChange={(e) => setProductModal({ ...productModal, portionSize: e.target.value })}
            />
            <TextField
              size="small"
              label="SKU"
              value={productModal.sku}
              onChange={(e) => setProductModal({ ...productModal, sku: e.target.value })}
            />
            <TextField
              size="small"
              type="number"
              label="Stock Qty"
              value={productModal.stockQty}
              onChange={(e) => setProductModal({ ...productModal, stockQty: e.target.value })}
            />
            <TextField
              size="small"
              label="Image URL (Cloudinary / HTTPS)"
              value={productModal.image}
              onChange={(e) => setProductModal({ ...productModal, image: e.target.value })}
            />
            <TextField
              size="small"
              label="Variants (Name:Delta, ...)"
              value={productModal.variantsText}
              onChange={(e) => setProductModal({ ...productModal, variantsText: e.target.value })}
            />
            <TextField
              size="small"
              label="Add-Ons (Name:Price, ...)"
              value={productModal.addOnsText}
              onChange={(e) => setProductModal({ ...productModal, addOnsText: e.target.value })}
            />
            <TextField
              size="small"
              label="Available From (HH:MM)"
              value={productModal.startTime}
              onChange={(e) => setProductModal({ ...productModal, startTime: e.target.value })}
            />
            <TextField
              size="small"
              label="Available Till (HH:MM)"
              value={productModal.endTime}
              onChange={(e) => setProductModal({ ...productModal, endTime: e.target.value })}
            />
            <TextField
              size="small"
              fullWidth
              label="Description"
              sx={{ gridColumn: { sm: 'span 2' } }}
              value={productModal.description}
              onChange={(e) => setProductModal({ ...productModal, description: e.target.value })}
            />
            <Box sx={{ gridColumn: { sm: 'span 2' }, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={productModal.isVeg}
                    onChange={(e) => setProductModal({ ...productModal, isVeg: e.target.checked })}
                  />
                }
                label="Pure Veg"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={productModal.isCombo}
                    onChange={(e) => setProductModal({ ...productModal, isCombo: e.target.checked })}
                  />
                }
                label="Combo Meal"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={productModal.inStock}
                    onChange={(e) => setProductModal({ ...productModal, inStock: e.target.checked })}
                  />
                }
                label="In Stock"
              />
              {['Breakfast', 'Lunch', 'Dinner', 'Night'].map((slot) => (
                <FormControlLabel
                  key={slot}
                  control={
                    <Switch
                      size="small"
                      checked={productModal.mealSlots.includes(slot)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setProductModal((p) => ({ ...p, mealSlots: [...p.mealSlots, slot] }));
                        } else {
                          setProductModal((p) => ({
                            ...p,
                            mealSlots: p.mealSlots.filter((x) => x !== slot),
                          }));
                        }
                      }}
                    />
                  }
                  label={slot}
                />
              ))}
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setProductModal((p) => ({ ...p, open: false }))}>Cancel</Button>
            <Button type="submit" variant="contained" color="primary">
              Save Item
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}