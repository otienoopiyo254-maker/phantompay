import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { calculateFee, getFeeBreakdown } from '../utils/feeCalculator';
import { Wallet, User, PremiumTier } from '../types';

const router = Router();

// Get wallet balance
router.get('/balance', authenticate, (req: AuthRequest, res: Response) => {
  const wallet = db.prepare(`
    SELECT w.*, u.premium_tier FROM wallets w
    JOIN users u ON w.user_id = u.id
    WHERE w.user_id = ? AND w.tenant_id = ?
  `).get(req.user!.userId, req.user!.tenantId) as (Wallet & { premium_tier: PremiumTier }) | undefined;

  if (!wallet) {
    res.status(404).json({ success: false, error: 'Wallet not found' });
    return;
  }

  res.json({
    success: true,
    data: {
      id: wallet.id,
      balance: wallet.balance,
      currency: wallet.currency,
      premiumTier: wallet.premium_tier
    }
  });
});

// Get fee estimate
router.get('/fee-estimate', authenticate, (req: AuthRequest, res: Response) => {
  const amount = parseFloat(req.query.amount as string);
  const type = req.query.type as string || 'send';

  if (!amount || amount <= 0) {
    res.status(400).json({ success: false, error: 'Valid amount is required' });
    return;
  }

  const user = db.prepare('SELECT premium_tier FROM users WHERE id = ?').get(req.user!.userId) as User | undefined;
  const premiumTier = user?.premium_tier || 'basic';
  const breakdown = getFeeBreakdown(amount, type, premiumTier);

  res.json({ success: true, data: breakdown });
});

// Deposit money
router.post('/deposit', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { amount, method } = req.body;

    if (!amount || amount <= 0) {
      res.status(400).json({ success: false, error: 'Valid amount is required' });
      return;
    }

    const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ? AND tenant_id = ?')
      .get(req.user!.userId, req.user!.tenantId) as Wallet | undefined;

    if (!wallet) {
      res.status(404).json({ success: false, error: 'Wallet not found' });
      return;
    }

    const txId = uuidv4();
    const reference = `DEP-${Date.now()}-${txId.substring(0, 8)}`;

    const txn = db.transaction(() => {
      // Update wallet balance
      db.prepare("UPDATE wallets SET balance = balance + ?, updated_at = datetime('now') WHERE id = ?")
        .run(amount, wallet.id);

      // Record transaction
      db.prepare(`
        INSERT INTO transactions (id, wallet_id, tenant_id, type, amount, fee, net_amount, status, description, reference)
        VALUES (?, ?, ?, 'deposit', ?, 0, ?, 'completed', ?, ?)
      `).run(txId, wallet.id, req.user!.tenantId, amount, amount, `Deposit via ${method || 'wallet'}`, reference);
    });

    txn();

    const updatedWallet = db.prepare('SELECT balance FROM wallets WHERE id = ?').get(wallet.id) as { balance: number };

    res.json({
      success: true,
      data: {
        transactionId: txId,
        reference,
        amount,
        newBalance: updatedWallet.balance
      },
      message: 'Deposit successful'
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Deposit failed';
    res.status(500).json({ success: false, error: message });
  }
});

// Send money (P2P transfer)
router.post('/send', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { amount, recipientEmail, description } = req.body;

    if (!amount || amount <= 0 || !recipientEmail) {
      res.status(400).json({ success: false, error: 'Amount and recipient email are required' });
      return;
    }

    const sender = db.prepare('SELECT premium_tier FROM users WHERE id = ?').get(req.user!.userId) as User | undefined;
    const premiumTier = sender?.premium_tier || 'basic';
    const fee = calculateFee(amount, 'send', premiumTier);
    const totalDeduction = amount + fee;

    const senderWallet = db.prepare('SELECT * FROM wallets WHERE user_id = ? AND tenant_id = ?')
      .get(req.user!.userId, req.user!.tenantId) as Wallet | undefined;

    if (!senderWallet) {
      res.status(404).json({ success: false, error: 'Wallet not found' });
      return;
    }

    if (senderWallet.balance < totalDeduction) {
      res.status(400).json({ success: false, error: 'Insufficient balance' });
      return;
    }

    // Find recipient in same tenant
    const recipientWallet = db.prepare(`
      SELECT w.* FROM wallets w
      JOIN users u ON w.user_id = u.id
      WHERE u.email = ? AND w.tenant_id = ?
    `).get(recipientEmail, req.user!.tenantId) as Wallet | undefined;

    if (!recipientWallet) {
      res.status(404).json({ success: false, error: 'Recipient not found in this network' });
      return;
    }

    if (senderWallet.id === recipientWallet.id) {
      res.status(400).json({ success: false, error: 'Cannot send money to yourself' });
      return;
    }

    const sendTxId = uuidv4();
    const receiveTxId = uuidv4();
    const reference = `TXN-${Date.now()}-${sendTxId.substring(0, 8)}`;

    const txn = db.transaction(() => {
      // Deduct from sender
      db.prepare("UPDATE wallets SET balance = balance - ?, updated_at = datetime('now') WHERE id = ?")
        .run(totalDeduction, senderWallet.id);

      // Credit recipient
      db.prepare("UPDATE wallets SET balance = balance + ?, updated_at = datetime('now') WHERE id = ?")
        .run(amount, recipientWallet.id);

      // Sender transaction
      db.prepare(`
        INSERT INTO transactions (id, wallet_id, tenant_id, type, amount, fee, net_amount, status, description, recipient_email, reference)
        VALUES (?, ?, ?, 'send', ?, ?, ?, 'completed', ?, ?, ?)
      `).run(sendTxId, senderWallet.id, req.user!.tenantId, amount, fee, amount, description || 'Money transfer', recipientEmail, reference);

      // Recipient transaction
      db.prepare(`
        INSERT INTO transactions (id, wallet_id, tenant_id, type, amount, fee, net_amount, status, description, sender_email, reference)
        VALUES (?, ?, ?, 'receive', ?, 0, ?, 'completed', ?, ?, ?)
      `).run(receiveTxId, recipientWallet.id, req.user!.tenantId, amount, amount, description || 'Money received', req.user!.email, reference);

      // Record platform revenue from fee
      if (fee > 0) {
        db.prepare(`
          INSERT INTO platform_revenue (id, tenant_id, transaction_id, type, amount, description)
          VALUES (?, ?, ?, 'transaction_fee', ?, ?)
        `).run(uuidv4(), req.user!.tenantId, sendTxId, fee, `P2P transfer fee (${premiumTier} tier)`);
      }
    });

    txn();

    const updatedWallet = db.prepare('SELECT balance FROM wallets WHERE id = ?').get(senderWallet.id) as { balance: number };

    res.json({
      success: true,
      data: {
        transactionId: sendTxId,
        reference,
        amount,
        fee,
        totalDeducted: totalDeduction,
        newBalance: updatedWallet.balance
      },
      message: 'Transfer successful'
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Transfer failed';
    res.status(500).json({ success: false, error: message });
  }
});

// Withdraw money
router.post('/withdraw', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { amount, method } = req.body;

    if (!amount || amount <= 0) {
      res.status(400).json({ success: false, error: 'Valid amount is required' });
      return;
    }

    const user = db.prepare('SELECT premium_tier FROM users WHERE id = ?').get(req.user!.userId) as User | undefined;
    const premiumTier = user?.premium_tier || 'basic';
    const fee = calculateFee(amount, 'withdrawal', premiumTier);
    const netAmount = amount - fee;

    const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ? AND tenant_id = ?')
      .get(req.user!.userId, req.user!.tenantId) as Wallet | undefined;

    if (!wallet) {
      res.status(404).json({ success: false, error: 'Wallet not found' });
      return;
    }

    if (wallet.balance < amount) {
      res.status(400).json({ success: false, error: 'Insufficient balance' });
      return;
    }

    const txId = uuidv4();
    const reference = `WDR-${Date.now()}-${txId.substring(0, 8)}`;

    const txn = db.transaction(() => {
      db.prepare("UPDATE wallets SET balance = balance - ?, updated_at = datetime('now') WHERE id = ?")
        .run(amount, wallet.id);

      db.prepare(`
        INSERT INTO transactions (id, wallet_id, tenant_id, type, amount, fee, net_amount, status, description, reference)
        VALUES (?, ?, ?, 'withdrawal', ?, ?, ?, 'completed', ?, ?)
      `).run(txId, wallet.id, req.user!.tenantId, amount, fee, netAmount, `Withdrawal via ${method || 'bank'}`, reference);

      if (fee > 0) {
        db.prepare(`
          INSERT INTO platform_revenue (id, tenant_id, transaction_id, type, amount, description)
          VALUES (?, ?, ?, 'withdrawal_fee', ?, ?)
        `).run(uuidv4(), req.user!.tenantId, txId, fee, `Withdrawal fee (${premiumTier} tier)`);
      }
    });

    txn();

    const updatedWallet = db.prepare('SELECT balance FROM wallets WHERE id = ?').get(wallet.id) as { balance: number };

    res.json({
      success: true,
      data: {
        transactionId: txId,
        reference,
        amount,
        fee,
        netAmount,
        newBalance: updatedWallet.balance
      },
      message: 'Withdrawal successful'
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Withdrawal failed';
    res.status(500).json({ success: false, error: message });
  }
});

export default router;
