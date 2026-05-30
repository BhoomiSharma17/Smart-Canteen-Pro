const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const nodemailer = require('nodemailer');

dotenv.config();

// -----------------------------
// MongoDB (optional)
// -----------------------------
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.warn(`MongoDB connection warning: ${error.message}`);
  }
};
connectDB();

// -----------------------------
// Outbound Email Transporter & Fallbacks
// -----------------------------
let emailTransporter;

const initEmailTransporter = async () => {
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    emailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    console.log('Outbound email SMTP Transporter configured.');
  } else {
    try {
      const testAccount = await nodemailer.createTestAccount();
      emailTransporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      console.log('--------------------------------------------------');
      console.log('🚀 SMTP sandbox fallback created at ethereal.email');
      console.log(`User: ${testAccount.user}`);
      console.log(`Pass: ${testAccount.pass}`);
      console.log('--------------------------------------------------');
    } catch (err) {
      console.warn('Failed to configure SMTP sandbox:', err.message);
    }
  }
};
initEmailTransporter();

const sendVerificationEmail = async (email, name, token) => {
  if (!emailTransporter) {
    console.warn('Outbound email transporter is not initialized. Logging verification token instead:', token);
    return;
  }

  const verificationLink = `${process.env.VITE_API_URL || 'http://localhost:5000'}/api/auth/verify-email?token=${token}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #f0f0f0; border-radius: 12px; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #ef4444 0%, #f97316 50%, #22c55e 100%); padding: 25px; text-align: center; border-radius: 12px 12px 0 0; color: #ffffff;">
        <h1 style="margin: 0; font-size: 24px; font-weight: 900;">Smart Canteen Pro</h1>
        <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">Verify your email address to start dining!</p>
      </div>
      <div style="padding: 25px; color: #333333; line-height: 1.6;">
        <h2 style="margin-top: 0; color: #ef4444;">Namaste, ${name}! 🙏</h2>
        <p>Thank you for registering an account on <strong>Smart Canteen Pro</strong>. We are absolutely thrilled to welcome you to the smart dining family.</p>
        <p>To finalize your registration and secure your canteen wallet, please confirm your email address by clicking the authentic link below:</p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verificationLink}" style="background: linear-gradient(to right, #ef4444, #f97316); color: #ffffff; text-decoration: none; padding: 12px 30px; font-size: 14px; font-weight: bold; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); display: inline-block;">
            Verify Email Address ✉️
          </a>
        </div>
        
        <p style="font-size: 12px; color: #666666;">Or copy and paste this verification URL directly into your browser:</p>
        <p style="font-size: 11px; color: #2563eb; background: #f3f4f6; padding: 10px; border-radius: 6px; word-break: break-all; font-family: monospace;">
          ${verificationLink}
        </p>
        
        <p>This verification link is secure and valid for the next 24 hours. If you did not register for this account, please ignore this email safely.</p>
      </div>
      <div style="border-top: 1px solid #f0f0f0; padding: 15px; text-align: center; font-size: 11px; color: #999999;">
        &copy; ${new Date().getFullYear()} Smart Canteen Pro. All rights reserved.<br>
        Campus Block C, Dehradun • Clement Town
      </div>
    </div>
  `;

  try {
    const info = await emailTransporter.sendMail({
      from: '"Smart Canteen Pro" <noreply@smartcanteen.pro>',
      to: email,
      subject: 'Verify Email - Smart Canteen Pro ✉️',
      html: html
    });

    console.log(`✉️ Verification email sent to ${email}`);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log('--------------------------------------------------');
      console.log('✉️ DEVELOPMENT TEST INBOX PREVIEW LINK:');
      console.log(previewUrl);
      console.log('--------------------------------------------------');
    }
  } catch (err) {
    console.error('Failed to send verification email:', err.message);
  }
};

const sendOrderConfirmationEmail = async (email, name, order) => {
  if (!emailTransporter) {
    console.warn('Outbound email transporter is not initialized. Logging order instead:', order._id);
    return;
  }

  const tokenString = `SCP-${String(order._id).slice(-6).toUpperCase()}`;
  const itemsHtml = order.items.map(item => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0;"><strong>${item.name}</strong><br><small style="color: #666;">${item.restaurantName || 'Smart Canteen'}</small></td>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0; text-align: center;">${item.quantity}</td>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0; text-align: right;">₹${item.price}</td>
      <td style="padding: 10px; border-bottom: 1px solid #f0f0f0; text-align: right;">₹${item.price * item.quantity}</td>
    </tr>
  `).join('');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #f0f0f0; border-radius: 12px; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #ef4444 0%, #f97316 50%, #22c55e 100%); padding: 25px; text-align: center; border-radius: 12px 12px 0 0; color: #ffffff;">
        <h1 style="margin: 0; font-size: 24px; font-weight: 900;">Smart Canteen Pro</h1>
        <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">Order Confirmed & Sent to Kitchen! 🍲</p>
      </div>
      <div style="padding: 25px; color: #333333; line-height: 1.6;">
        <h2 style="margin-top: 0; color: #22c55e;">Namaste, ${name}! 🙏</h2>
        <p>Your payment has been successfully cleared and settled. Your hot meal order has been submitted directly to the kitchen!</p>
        
        <div style="background: #f0fdf4; border: 2px dashed #22c55e; border-radius: 12px; padding: 20px; text-align: center; margin: 25px 0;">
          <small style="color: #166534; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em;">Your Counter Collection Token</small>
          <h3 style="margin: 5px 0 0 0; font-size: 32px; font-weight: 900; color: #166534; letter-spacing: 2px;">${tokenString}</h3>
          <p style="margin: 10px 0 0 0; font-size: 13px; color: #166534;">Please present this token at the canteen collection counter to claim your hot food.</p>
        </div>

        <h3 style="border-bottom: 2px solid #f0f0f0; padding-bottom: 8px; margin-top: 30px; color: #333;">Itemized Receipt</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <thead>
            <tr style="background: #f9fafb;">
              <th style="padding: 10px; text-align: left; border-bottom: 2px solid #e5e7eb;">Dish</th>
              <th style="padding: 10px; text-align: center; border-bottom: 2px solid #e5e7eb;">Qty</th>
              <th style="padding: 10px; text-align: right; border-bottom: 2px solid #e5e7eb;">Price</th>
              <th style="padding: 10px; text-align: right; border-bottom: 2px solid #e5e7eb;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="margin-top: 20px; border-top: 2px solid #f0f0f0; padding-top: 15px; font-size: 14px; text-align: right;">
          <p style="margin: 5px 0;">Subtotal: <strong>₹${order.totalAmount}</strong></p>
          ${order.couponCode ? `<p style="margin: 5px 0; color: #b91c1c;">Coupon (${order.couponCode}): <strong>-₹${order.couponDiscount}</strong></p>` : ''}
          <h3 style="margin: 10px 0 0 0; color: #333; font-size: 18px;">Grand Total Paid: <span style="color: #22c55e;">₹${order.finalAmount}</span></h3>
        </div>

        <p style="margin-top: 30px; font-size: 12px; color: #666; text-align: center; font-style: italic;">
          Thank you for dining smart with us! Your order will be ready for pickup shortly.
        </p>
      </div>
      <div style="border-top: 1px solid #f0f0f0; padding: 15px; text-align: center; font-size: 11px; color: #999999;">
        &copy; ${new Date().getFullYear()} Smart Canteen Pro. All rights reserved.<br>
        Campus Block C, Dehradun • Clement Town
      </div>
    </div>
  `;

  try {
    const info = await emailTransporter.sendMail({
      from: '"Smart Canteen Pro" <noreply@smartcanteen.pro>',
      to: email,
      subject: `Order Confirmed (${tokenString}) - Smart Canteen Pro 🍲`,
      html: html
    });

    console.log(`✉️ Order confirmation email sent to ${email} for Token ${tokenString}`);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log('--------------------------------------------------');
      console.log('✉️ DEVELOPMENT TEST INBOX ORDER PREVIEW LINK:');
      console.log(previewUrl);
      console.log('--------------------------------------------------');
    }
  } catch (err) {
    console.error('Failed to send order confirmation email:', err.message);
  }
};

// -----------------------------
// Razorpay Initialization
// -----------------------------
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_00000000000000000',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'test_secret_00000000000000000'
});

const User =
  mongoose.models.User ||
  mongoose.model(
    'User',
    new mongoose.Schema(
      {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: { type: String, required: true, minlength: 6 },
        isVerified: { type: Boolean, default: false },
        verificationToken: { type: String }
      },
      { timestamps: true }
    )
  );

const Restaurant =
  mongoose.models.Restaurant ||
  mongoose.model(
    'Restaurant',
    new mongoose.Schema(
      {
        slug: { type: String, required: true, unique: true, trim: true },
        name: { type: String, required: true, trim: true },
        location: { type: String, required: true, trim: true },
        rating: { type: Number, required: true, min: 0, max: 5 },
        cuisine: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        image: { type: String, required: true, trim: true },
        coordinates: { type: [Number], required: true }, // [latitude, longitude]
        category: { type: String, trim: true, default: 'meals' },
      },
      { timestamps: true }
    )
  );

const MenuItem =
  mongoose.models.MenuItem ||
  mongoose.model(
    'MenuItem',
    new mongoose.Schema(
      {
        restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
        name: { type: String, required: true, trim: true },
        price: { type: Number, required: true, min: 1 },
        image: { type: String, required: true, trim: true },
        calories: { type: Number, default: 0 },
        protein: { type: Number, default: 0 },
        carbs: { type: Number, default: 0 },
        fats: { type: Number, default: 0 },
        isVeg: { type: Boolean, default: true }
      },
      { timestamps: true }
    )
  );

const Coupon =
  mongoose.models.Coupon ||
  mongoose.model(
    'Coupon',
    new mongoose.Schema(
      {
        code: { type: String, required: true, unique: true, uppercase: true, trim: true },
        discountType: { type: String, required: true, enum: ['percentage', 'flat'] },
        discountValue: { type: Number, required: true, min: 0 },
        minOrderAmount: { type: Number, required: true, min: 0 },
        expiryDate: { type: Date, required: true },
        isActive: { type: Boolean, required: true, default: true },
      },
      { timestamps: true }
    )
  );

const Order =
  mongoose.models.Order ||
  mongoose.model(
    'Order',
    new mongoose.Schema(
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        items: [{
          restaurantId: { type: String, required: true },
          restaurantName: { type: String, required: true },
          name: { type: String, required: true },
          price: { type: Number, required: true },
          quantity: { type: Number, required: true, min: 1 },
          image: { type: String, required: true }
        }],
        totalAmount: { type: Number, required: true, min: 0 },
        couponCode: { type: String },
        couponDiscount: { type: Number, default: 0 },
        finalAmount: { type: Number, required: true, min: 0 },
        paymentStatus: { type: String, required: true, enum: ['pending', 'paid', 'failed'], default: 'pending' },
        razorpayOrderId: { type: String },
        razorpayPaymentId: { type: String },
        razorpaySignature: { type: String },
        orderStatus: { type: String, required: true, enum: ['preparing', 'ready', 'delivered'], default: 'preparing' },
        pickupTime: { type: String, default: 'ASAP' }
      },
      { timestamps: true }
    )
  );

// -----------------------------
// Curated Restaurants + Menus
// (also used as DB fallback)
// -----------------------------
const restaurantsSeed = [
  {
    id: 'haldirams',
    name: "Haldiram's",
    location: 'Delhi',
    rating: 4.5,
    cuisine: 'Chaat & North Indian',
    description: 'Popular for street-food style snacks, chaat platters, and festive sweets.',
    image: '/images/restaurants/haldirams.jpg',
    coordinates: [28.6139, 77.2090],
    category: 'meals',
  },
  {
    id: 'bikanervala',
    name: 'Bikanervala',
    location: 'Dehradun',
    rating: 4.3,
    cuisine: 'Sweets & Chaat',
    description: 'A classic destination for rich chaat, mithai, and quick Indian meal combos.',
    image: '/images/restaurants/bikanervala.jpg',
    coordinates: [30.3165, 78.0322],
    category: 'meals',
  },
  {
    id: 'saravana-bhavan',
    name: 'Saravana Bhavan',
    location: 'Mumbai',
    rating: 4.7,
    cuisine: 'South Indian',
    description: 'Famous for authentic South Indian vegetarian food and crisp dosas.',
    image: '/images/restaurants/saravana-bhavan.jpg',
    coordinates: [19.0760, 72.8777],
    category: 'meals',
  },
  {
    id: 'dominos-india',
    name: "Domino's India",
    location: 'Delhi',
    rating: 4.2,
    cuisine: 'Pizza & Quick Bites',
    description: 'Popular for quick meals with Indian-favorite toppings and sides.',
    image: '/images/restaurants/dominos-india.jpg',
    coordinates: [28.6139, 77.2090],
    category: 'meals',
  },
  {
    id: 'sagar-ratna',
    name: 'Sagar Ratna',
    location: 'Delhi',
    rating: 4.4,
    cuisine: 'South Indian',
    description: 'Known for comforting tiffin classics with fresh chutneys and sambhar.',
    image: '/images/restaurants/sagar-ratna.jpg',
    coordinates: [28.6139, 77.2090],
    category: 'meals',
  },
  {
    id: 'the-swings-cafe',
    name: 'The Swings Cafe - A Family Restaurant & Bar',
    location: 'Dehradun',
    rating: 4.6,
    cuisine: 'Modern café + family dining',
    description: 'Perfect blend of modern café ambiance with family-friendly dining options.',
    image: '/images/restaurants/the-swings-cafe.jpg',
    coordinates: [30.3165, 78.0322],
    category: 'meals',
  },
  {
    id: 'barbeque-nation',
    name: 'Barbeque Nation',
    location: 'Mumbai',
    rating: 4.7,
    cuisine: 'Grill & BBQ',
    description: 'Famous for live grill BBQ and unlimited buffet experience.',
    image: '/images/restaurants/barbeque-nation.jpg',
    coordinates: [19.0760, 72.8777],
    category: 'meals',
  },
  {
    id: 'cafe-coffee-day',
    name: 'Café Coffee Day',
    location: 'Bangalore',
    rating: 4.1,
    cuisine: 'Café & Beverages',
    description: 'Popular coffee chain serving beverages, snacks, and desserts.',
    image: '/images/restaurants/cafe-coffee-day.jpg',
    coordinates: [12.9716, 77.5946],
    category: 'sweets',
  },
  {
    id: 'punjab-grill',
    name: 'Punjab Grill',
    location: 'Delhi',
    rating: 4.5,
    cuisine: 'North Indian',
    description: 'Authentic Punjabi cuisine with rich flavors and traditional recipes.',
    image: '/images/restaurants/punjab-grill.jpg',
    coordinates: [28.6139, 77.2090],
    category: 'meals',
  },
  {
    id: 'karims',
    name: "Karim's",
    location: 'Old Delhi',
    rating: 4.8,
    cuisine: 'Mughlai & North Indian',
    description: 'Serving legendary royal Mughlai dishes in the heart of Old Delhi since 1913.',
    image: '/images/restaurants/karims.jpg',
    coordinates: [28.6499, 77.2337],
    category: 'meals',
  },
  {
    id: 'mtr',
    name: 'Mavalli Tiffin Room (MTR)',
    location: 'Bangalore',
    rating: 4.9,
    cuisine: 'Authentic South Indian',
    description: 'A heritage culinary landmark serving legendary traditional South Indian breakfast delicacies.',
    image: '/images/restaurants/mtr.jpg',
    coordinates: [12.9551, 77.5857],
    category: 'meals',
  },
  {
    id: 'mcdonalds',
    name: "McDonald's",
    location: 'Delhi',
    rating: 4.4,
    cuisine: 'Burgers & Fast Food',
    description: 'World-famous golden fries, iconic burgers, and delicious crispy chicken.',
    image: '/images/restaurants/mcdonalds.jpg',
    coordinates: [28.6120, 77.2290],
    category: 'meals',
  },
  {
    id: 'dunkin-donuts',
    name: "Dunkin' Donuts",
    location: 'Delhi',
    rating: 4.3,
    cuisine: 'Donuts, Coffee & Bakery',
    description: 'Freshly glazed gourmet donuts, sweet pastries, and artisan coffee brews.',
    image: '/images/restaurants/dunkin-donuts.jpg',
    coordinates: [28.6145, 77.2050],
    category: 'sweets',
  },
  {
    id: 'baskin-robbins',
    name: 'Baskin Robbins',
    location: 'Mumbai',
    rating: 4.5,
    cuisine: 'Ice Cream & Desserts',
    description: '31 legendary flavors of rich premium ice creams, sundae cups, and shakes.',
    image: '/images/restaurants/baskin-robbins.jpg',
    coordinates: [19.0820, 72.8810],
    category: 'sweets',
  },
  {
    id: 'bakery',
    name: 'Artisan Crumb Bakery',
    location: 'Dehradun',
    rating: 4.6,
    cuisine: 'Cakes, Pastries & Bakery',
    description: 'Freshly baked premium bread loaves, cupcakes, and chocolate celebration cakes.',
    image: '/images/restaurants/bakery.jpg',
    coordinates: [30.3200, 78.0400],
    category: 'sweets',
  },
  {
    id: 'kanti-sweets',
    name: 'Kanti Sweets',
    location: 'Bangalore',
    rating: 4.7,
    cuisine: 'Traditional Indian Sweets',
    description: 'Authentic rich traditional Indian sweets and dry fruit delicacies made with pure ghee.',
    image: '/images/restaurants/kanti-sweets.jpg',
    coordinates: [12.9780, 77.6010],
    category: 'sweets',
  },
  {
    id: 'paradise-biryani',
    name: 'Paradise Biryani',
    location: 'Dehradun',
    rating: 4.8,
    cuisine: 'Hyderabadi Biryani & Kebabs',
    description: 'World-famous legendary Hyderabadi Dum Biryani cooked with authentic spices and fresh basmati rice.',
    image: '/images/restaurants/paradise-biryani.jpg',
    coordinates: [30.3165, 78.0322],
    category: 'meals',
  },
  {
    id: 'chai-point',
    name: 'Chai Point',
    location: 'Dehradun',
    rating: 4.4,
    cuisine: 'Tea, Snacks & Breakfast',
    description: 'Refreshing hot ginger & masala chai brewed fresh, paired with delicious bun maska and samosas.',
    image: '/images/restaurants/chai-point.jpg',
    coordinates: [30.3200, 78.0400],
    category: 'meals',
  },
  {
    id: 'gianis',
    name: "Giani's Ice Cream",
    location: 'Dehradun',
    rating: 4.7,
    cuisine: 'Ice Cream, Sundaes & Indian Desserts',
    description: 'Legendary rich ice cream sundaes, authentic Rabri Faluda, and delicious chocolate shakes.',
    image: '/images/restaurants/gianis.jpg',
    coordinates: [30.3165, 78.0322],
    category: 'sweets',
  },
  {
    id: 'kfc-india',
    name: 'KFC India',
    location: 'Dehradun',
    rating: 4.5,
    cuisine: 'Crispy Chicken & Burgers',
    description: 'Crispy, golden, world-famous fried chicken, spicy chicken burgers, and crunchy bucket meals.',
    image: '/images/restaurants/kfc-india.jpg',
    coordinates: [30.3165, 78.0322],
    category: 'meals',
  },
  {
    id: 'keventers',
    name: 'Keventers',
    location: 'Dehradun',
    rating: 4.6,
    cuisine: 'Premium Milkshakes & Beverages',
    description: 'Iconic, thick and creamy legendary milkshakes served in collectible signature glass bottles.',
    image: '/images/restaurants/keventers.jpg',
    coordinates: [30.3200, 78.0400],
    category: 'sweets',
  },
  {
    id: 'wow-momo',
    name: 'Wow! Momo',
    location: 'Dehradun',
    rating: 4.4,
    cuisine: 'Tibetan Momos & Dumplings',
    description: 'Fresh steamed, pan-fried, sizzling, and mouthwatering chocolate momos with authentic Tibetan dipping sauces.',
    image: '/images/restaurants/wow-momo.jpg',
    coordinates: [30.3165, 78.0322],
    category: 'meals',
  },
];

const menuByRestaurant = {
  haldirams: [
    { name: 'Raj Kachori', price: 180, image: '/images/menu/raj-kachori.jpg' },
    { name: 'Chole Bhature', price: 220, image: '/images/menu/chole-bhature.jpg' },
    { name: 'Pani Puri', price: 140, image: '/images/menu/pani-puri.jpg' },
    { name: 'Samosa Chaat', price: 160, image: '/images/menu/samosa-chaat.jpg' },
  ],
  bikanervala: [
    { name: 'Dahi Bhalla', price: 170, image: '/images/menu/dahi-bhalla.jpg' },
    { name: 'Papdi Chaat', price: 165, image: '/images/menu/papdi-chaat.jpg' },
    { name: 'Kesar Rasmalai', price: 190, image: '/images/menu/rasmalai.jpg' },
    { name: 'Aloo Tikki Chaat', price: 160, image: '/images/menu/aloo-tikki.jpg' },
  ],
  'saravana-bhavan': [
    { name: 'Masala Dosa', price: 210, image: '/images/menu/masala-dosa.jpg' },
    { name: 'Idli Sambar', price: 150, image: '/images/menu/idli-sambar.jpg' },
    { name: 'Medu Vada', price: 140, image: '/images/menu/medu-vada.jpg' },
    { name: 'Filter Coffee', price: 90, image: '/images/menu/filter-coffee.jpg' },
  ],
  'dominos-india': [
    { name: 'Farmhouse Pizza', price: 329, image: '/images/menu/farmhouse-pizza.jpg' },
    { name: 'Paneer Makhani Pizza', price: 359, image: '/images/menu/paneer-makhani-pizza.jpg' },
    { name: 'Margherita Pizza', price: 299, image: '/images/menu/margherita-pizza.jpg' },
    { name: 'Garlic Breadsticks', price: 149, image: '/images/menu/garlic-bread.jpg' },
  ],
  'sagar-ratna': [
    { name: 'Rava Dosa', price: 220, image: '/images/menu/rava-dosa.jpg' },
    { name: 'Onion Uttapam', price: 210, image: '/images/menu/onion-uttapam.jpg' },
    { name: 'Mini Tiffin', price: 260, image: '/images/menu/mini-tiffin.jpg' },
    { name: 'Curd Rice', price: 170, image: '/images/menu/curd-rice.jpg' },
  ],
  'the-swings-cafe': [
    { name: 'Margherita Pizza', price: 250, image: '/images/menu/margherita-pizza.jpg' },
    { name: 'White Sauce Pasta', price: 280, image: '/images/menu/white-sauce-pasta.jpg' },
    { name: 'Veg Burger', price: 150, image: '/images/menu/veg-burger.jpg' },
    { name: 'Chicken Burger', price: 180, image: '/images/menu/chicken-burger.jpg' },
    { name: 'French Fries', price: 120, image: '/images/menu/french-fries.jpg' },
    { name: 'Cold Coffee', price: 150, image: '/images/menu/cold-coffee.jpg' },
  ],
  'barbeque-nation': [
    { name: 'Grilled Chicken', price: 450, image: '/images/menu/grilled-chicken.jpg' },
    { name: 'BBQ Platter', price: 650, image: '/images/menu/bbq-platter.jpg' },
    { name: 'Veg Skewers', price: 380, image: '/images/menu/veg-skewers.jpg' },
    { name: 'Fish Tikka', price: 420, image: '/images/menu/fish-tikka.jpg' },
  ],
  'cafe-coffee-day': [
    { name: 'Cappuccino', price: 180, image: '/images/menu/cappuccino.jpg' },
    { name: 'Latte', price: 200, image: '/images/menu/latte.jpg' },
    { name: 'Sandwich', price: 120, image: '/images/menu/sandwich.jpg' },
    { name: 'Brownie', price: 150, image: '/images/menu/brownie.jpg' },
  ],
  'punjab-grill': [
    { name: 'Butter Chicken', price: 380, image: '/images/menu/butter-chicken.jpg' },
    { name: 'Dal Makhani', price: 280, image: '/images/menu/dal-makhani.jpg' },
    { name: 'Naan Bread', price: 80, image: '/images/menu/naan-bread.jpg' },
    { name: 'Lassi', price: 120, image: '/images/menu/lassi.jpg' },
  ],
  karims: [
    { name: 'Mutton Korma', price: 420, image: '/images/menu/mutton-korma.jpg' },
    { name: 'Chicken Jahangiri', price: 380, image: '/images/menu/chicken-jahangiri.jpg' },
    { name: 'Khamiri Naan', price: 60, image: '/images/menu/naan-bread.jpg' },
    { name: 'Shahi Tukda', price: 150, image: '/images/menu/shahi-tukda.jpg' },
  ],
  mtr: [
    { name: 'MTR Special Dosa', price: 180, image: '/images/menu/masala-dosa.jpg' },
    { name: 'Idli Sambar', price: 150, image: '/images/menu/idli-sambar.jpg' },
    { name: 'Mini Tiffin', price: 260, image: '/images/menu/mini-tiffin.jpg' },
    { name: 'MTR Filter Coffee', price: 90, image: '/images/menu/filter-coffee.jpg' },
  ],
  mcdonalds: [
    { name: 'McSpicy Chicken Burger', price: 199, image: '/images/menu/chicken-burger.jpg' },
    { name: 'McVeggie Burger', price: 149, image: '/images/menu/sandwich.jpg' },
    { name: 'McAloo Tikki Burger', price: 99, image: '/images/menu/veg-burger.jpg' },
    { name: 'Golden French Fries (L)', price: 119, image: '/images/menu/french-fries.jpg' },
  ],
  'dunkin-donuts': [
    { name: 'Classic Glazed Donut', price: 90, image: '/images/menu/glazed-donut.jpg' },
    { name: 'Chocolate Frosted Donut', price: 110, image: '/images/menu/chocolate-donut.jpg' },
    { name: 'Hazelnut Iced Coffee', price: 160, image: '/images/menu/hazelnut-coffee.jpg' },
    { name: 'Chocolate Brownie', price: 150, image: '/images/menu/brownie.jpg' },
  ],
  'baskin-robbins': [
    { name: 'Mississippi Mud Scoop', price: 120, image: '/images/menu/mississippi-mud.jpg' },
    { name: 'Cotton Candy Scoop', price: 110, image: '/images/menu/cotton-candy.jpg' },
    { name: 'Chocolate Brownie Cup', price: 150, image: '/images/menu/brownie-cup.jpg' },
  ],
  bakery: [
    { name: 'Red Velvet Cupcake', price: 95, image: '/images/menu/red-velvet-cupcake.jpg' },
    { name: 'Blueberry Cheesecake', price: 180, image: '/images/menu/rasmalai.jpg' },
    { name: 'Artisan Grilled Sandwich', price: 150, image: '/images/menu/sandwich.jpg' },
    { name: 'Warm Fudge Brownie', price: 120, image: '/images/menu/brownie.jpg' },
  ],
  'kanti-sweets': [
    { name: 'Kaju Katli (250g)', price: 250, image: '/images/menu/kaju-katli.jpg' },
    { name: 'Pure Ghee Ladoo (4 pcs)', price: 120, image: '/images/menu/ghee-ladoo.jpg' },
    { name: 'Assorted Rasmalai (2 pcs)', price: 190, image: '/images/menu/rasmalai.jpg' },
    { name: 'Crispy Aloo Samosa (2 pcs)', price: 80, image: '/images/menu/aloo-tikki.jpg' },
  ],
  'paradise-biryani': [
    { name: 'Special Chicken Biryani', price: 290, image: '/images/menu/biryani.jpg' },
    { name: 'Nizami Mutton Biryani', price: 340, image: '/images/menu/biryani.jpg' },
    { name: 'Paneer Tikka Biryani', price: 250, image: '/images/menu/biryani.jpg' },
    { name: 'Double Ka Meetha', price: 120, image: '/images/menu/rasmalai.jpg' },
  ],
  'chai-point': [
    { name: 'Ginger Chai Flask', price: 110, image: '/images/menu/filter-coffee.jpg' },
    { name: 'Elachi Masala Chai', price: 90, image: '/images/menu/filter-coffee.jpg' },
    { name: 'Hot Bun Maska', price: 70, image: '/images/menu/sandwich.jpg' },
    { name: 'Crispy Samosa (2 pcs)', price: 60, image: '/images/menu/samosa.jpg' },
  ],
  gianis: [
    { name: 'Giani Special Rabri Faluda', price: 180, image: '/images/menu/rasmalai.jpg' },
    { name: 'Hot Fudge Sundae', price: 190, image: '/images/menu/mississippi-mud.jpg' },
    { name: 'Rich Kesar Kulfi Cup', price: 110, image: '/images/menu/cotton-candy.jpg' },
    { name: 'Belgian Chocolate Shake', price: 160, image: '/images/menu/cold-coffee.jpg' },
  ],
  'kfc-india': [
    { name: '8 Pc Hot & Crispy Chicken Bucket', price: 590, image: '/images/menu/grilled-chicken.jpg' },
    { name: 'Chicken Zinger Burger', price: 199, image: '/images/menu/chicken-burger.jpg' },
    { name: 'Veg Zinger Burger', price: 169, image: '/images/menu/veg-burger.jpg' },
    { name: 'Popcorn Chicken (M)', price: 149, image: '/images/menu/grilled-chicken.jpg' },
  ],
  keventers: [
    { name: 'Original Chocolate Shake', price: 180, image: '/images/menu/cold-coffee.jpg' },
    { name: 'Strawberry Shake', price: 160, image: '/images/menu/cold-coffee.jpg' },
    { name: 'Cold Coffee Classic', price: 150, image: '/images/menu/cold-coffee.jpg' },
    { name: 'Butterscotch Shake', price: 170, image: '/images/menu/cold-coffee.jpg' },
  ],
  'wow-momo': [
    { name: 'Veg Steamed Momos (6 Pcs)', price: 120, image: '/images/menu/mini-tiffin.jpg' },
    { name: 'Chicken Fried Momos (6 Pcs)', price: 160, image: '/images/menu/mini-tiffin.jpg' },
    { name: 'Paneer Pan-Fried Momos (6 Pcs)', price: 150, image: '/images/menu/mini-tiffin.jpg' },
    { name: 'Chocolate Momos (4 Pcs)', price: 130, image: '/images/menu/brownie.jpg' },
  ],
};

// Seed coupons data
const couponsSeed = [
  {
    code: 'SAVE20',
    discountType: 'percentage',
    discountValue: 20,
    minOrderAmount: 200,
    expiryDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days from now
    isActive: true,
  },
  {
    code: 'FLAT50',
    discountType: 'flat',
    discountValue: 50,
    minOrderAmount: 300,
    expiryDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days from now
    isActive: true,
  },
  {
    code: 'NEWUSER',
    discountType: 'percentage',
    discountValue: 30,
    minOrderAmount: 150,
    expiryDate: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000), // 120 days from now
    isActive: true,
  },
  {
    code: 'WEEKEND25',
    discountType: 'percentage',
    discountValue: 25,
    minOrderAmount: 250,
    expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
    isActive: true,
  },
  {
    code: 'FLAT100',
    discountType: 'flat',
    discountValue: 100,
    minOrderAmount: 500,
    expiryDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000), // 45 days from now
    isActive: true,
  },
];

// Seed DB one-time (optional)
const seedRestaurantsToDb = async () => {
  if (mongoose.connection.readyState !== 1) return;

  // Wipe and re-seed to keep database fully in sync with updated restaurants list!
  await Restaurant.deleteMany({});
  await MenuItem.deleteMany({});

  const restaurantDocs = await Restaurant.insertMany(
    restaurantsSeed.map((r) => ({
      slug: r.id,
      name: r.name,
      location: r.location,
      rating: r.rating,
      cuisine: r.cuisine,
      description: r.description,
      image: r.image,
      coordinates: r.coordinates,
      category: r.category,
    }))
  );

  const bySlug = Object.fromEntries(restaurantDocs.map((doc) => [doc.slug, doc]));
  const menuDocs = Object.entries(menuByRestaurant).flatMap(([slug, items]) =>
    items.map((i) => {
      const isVeg = !i.name.toLowerCase().includes('chicken') && 
                    !i.name.toLowerCase().includes('fish') && 
                    !i.name.toLowerCase().includes('mutton') &&
                    !i.name.toLowerCase().includes('meat');
      const calories = Math.floor(Math.random() * 250) + 150; // 150 to 400 kcal
      const protein = isVeg ? Math.floor(Math.random() * 8) + 4 : Math.floor(Math.random() * 18) + 12;
      const carbs = Math.floor(Math.random() * 35) + 15;
      const fats = Math.floor(Math.random() * 12) + 4;

      return {
        restaurant: bySlug[slug]._id,
        name: i.name,
        price: i.price,
        image: i.image,
        calories,
        protein,
        carbs,
        fats,
        isVeg
      };
    })
  );

  await MenuItem.insertMany(menuDocs);
  
  // Seed coupons
  const couponCount = await Coupon.countDocuments();
  if (couponCount === 0) {
    await Coupon.insertMany(couponsSeed);
    console.log('Sample coupons seeded to database');
  }
};
mongoose.connection.once('open', () => {
  console.log('MongoDB connection open. Seeding database...');
  seedRestaurantsToDb().catch((e) => console.warn(`Restaurant seed skipped: ${e.message}`));
});

// -----------------------------
// Fallback user store (when Mongo is down)
// -----------------------------
const fallbackUsersFile = path.join(__dirname, 'data', 'users.json');

const ensureUsersFile = async () => {
  await fs.mkdir(path.dirname(fallbackUsersFile), { recursive: true });
  try {
    await fs.access(fallbackUsersFile);
  } catch {
    await fs.writeFile(fallbackUsersFile, '[]', 'utf-8');
  }
};

const readFallbackUsers = async () => {
  await ensureUsersFile();
  const data = await fs.readFile(fallbackUsersFile, 'utf-8');
  return JSON.parse(data);
};

const writeFallbackUsers = async (users) => {
  await ensureUsersFile();
  await fs.writeFile(fallbackUsersFile, JSON.stringify(users, null, 2), 'utf-8');
};

// -----------------------------
// Auth helpers + middleware
// -----------------------------
const isValidEmail = (email) => /\S+@\S+\.\S+/.test(email);
const signToken = (userId) => jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });

const protect = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized: token missing' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.id;
    return next();
  } catch {
    return res.status(401).json({ message: 'Unauthorized: invalid token' });
  }
};

// -----------------------------
// Express app + routes
// -----------------------------
const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Smart Canteen Pro API is running' });
});

// Auth
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) return res.status(400).json({ message: 'All fields are required' });
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

    const dbConnected = mongoose.connection.readyState === 1;
    const normalizedEmail = email.toLowerCase();

    const existingUser = dbConnected
      ? await User.findOne({ email: normalizedEmail })
      : (await readFallbackUsers()).find((u) => u.email === normalizedEmail);

    if (existingUser) return res.status(409).json({ message: 'Email already registered' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(16).toString('hex');

    let user;
    if (dbConnected) {
      user = await User.create({ 
        name, 
        email: normalizedEmail, 
        password: hashedPassword,
        isVerified: false,
        verificationToken
      });
    } else {
      const users = await readFallbackUsers();
      user = { 
        _id: `local-${Date.now()}`, 
        name, 
        email: normalizedEmail, 
        password: hashedPassword,
        isVerified: false,
        verificationToken
      };
      users.push(user);
      await writeFallbackUsers(users);
    }

    // Trigger verification email dispatch asynchronously (so registration stays super fast!)
    sendVerificationEmail(normalizedEmail, name, verificationToken).catch(err => {
      console.error('Asynchronous verification email failed:', err.message);
    });

    return res.status(201).json({ 
      message: 'VERIFICATION_SENT', 
      user: { id: user._id, name: user.name, email: user.email } 
    });
  } catch (error) {
    return res.status(500).json({ message: 'Registration failed', error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const dbConnected = mongoose.connection.readyState === 1;
    const normalizedEmail = email.toLowerCase();

    const user = dbConnected
      ? await User.findOne({ email: normalizedEmail })
      : (await readFallbackUsers()).find((u) => u.email === normalizedEmail);

    if (!user) return res.status(401).json({ message: 'Invalid email or password' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: 'Invalid email or password' });

    // Step 6: Block unverified users from logging in
    if (user.isVerified === false) {
      return res.status(403).json({ message: 'UNVERIFIED', email: user.email });
    }

    const token = signToken(user._id.toString());
    return res.status(200).json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) {
    return res.status(500).json({ message: 'Login failed', error: error.message });
  }
});

app.get('/api/auth/verify-email', async (req, res) => {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).send('<h1>Error</h1><p>Verification token is missing.</p>');

    const dbConnected = mongoose.connection.readyState === 1;
    let user;

    if (dbConnected) {
      user = await User.findOne({ verificationToken: token });
      if (!user) {
        return res.status(400).send('<h1>Error</h1><p>Invalid or expired verification token.</p>');
      }
      user.isVerified = true;
      user.verificationToken = undefined;
      await user.save();
    } else {
      const users = await readFallbackUsers();
      const index = users.findIndex(u => u.verificationToken === token);
      if (index === -1) {
        return res.status(400).send('<h1>Error</h1><p>Invalid or expired verification token.</p>');
      }
      users[index].isVerified = true;
      users[index].verificationToken = undefined;
      user = users[index];
      await writeFallbackUsers(users);
    }

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
    return res.redirect(`${clientUrl}/verify-email?status=success`);
  } catch (error) {
    return res.status(500).send(`<h1>Server Error</h1><p>${error.message}</p>`);
  }
});

app.post('/api/auth/resend-verification', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const dbConnected = mongoose.connection.readyState === 1;
    const normalizedEmail = email.toLowerCase();
    let user;

    if (dbConnected) {
      user = await User.findOne({ email: normalizedEmail });
    } else {
      user = (await readFallbackUsers()).find(u => u.email === normalizedEmail);
    }

    if (!user) {
      return res.status(404).json({ message: 'No registered user found with this email' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'This email is already verified. Please login.' });
    }

    const newToken = crypto.randomBytes(16).toString('hex');

    if (dbConnected) {
      user.verificationToken = newToken;
      await user.save();
    } else {
      const users = await readFallbackUsers();
      const index = users.findIndex(u => u.email === normalizedEmail);
      users[index].verificationToken = newToken;
      await writeFallbackUsers(users);
    }

    sendVerificationEmail(normalizedEmail, user.name, newToken).catch(err => {
      console.error('Asynchronous verification email failed:', err.message);
    });

    return res.status(200).json({ message: 'VERIFICATION_RESENT' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to resend verification email', error: error.message });
  }
});

app.get('/api/auth/me', protect, async (req, res) => {
  try {
    const dbConnected = mongoose.connection.readyState === 1;

    if (dbConnected) {
      const user = await User.findById(req.userId).select('name email');
      if (!user) return res.status(404).json({ message: 'User not found' });
      return res.status(200).json({ user: { id: user._id, name: user.name, email: user.email } });
    }

    const users = await readFallbackUsers();
    const user = users.find((u) => String(u._id) === String(req.userId));
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.status(200).json({ user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load profile', error: error.message });
  }
});

// Restaurants
app.get('/api/restaurants', async (req, res) => {
  try {
    const dbConnected = mongoose.connection.readyState === 1;
    if (!dbConnected) return res.status(200).json(restaurantsSeed);

    const docs = await Restaurant.find().sort({ name: 1 });
    if (!docs.length) return res.status(200).json(restaurantsSeed);

    return res.status(200).json(
      docs.map((r) => ({
        id: r.slug,
        name: r.name,
        location: r.location,
        rating: r.rating,
        cuisine: r.cuisine,
        description: r.description,
        image: r.image,
        coordinates: r.coordinates,
        category: r.category,
      }))
    );
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch restaurants', error: error.message });
  }
});

app.get('/api/restaurants/:id/menu', async (req, res) => {
  try {
    const { id } = req.params;
    const curated = menuByRestaurant[id] || [];

    const fallbackRestaurant = restaurantsSeed.find((r) => r.id === id);
    const dbConnected = mongoose.connection.readyState === 1;

    if (!dbConnected) {
      if (!fallbackRestaurant) return res.status(404).json({ message: 'Restaurant not found' });
      return res.status(200).json({ restaurant: fallbackRestaurant, menu: curated });
    }

    const restaurantDoc = await Restaurant.findOne({ slug: id });
    if (!restaurantDoc && !fallbackRestaurant) return res.status(404).json({ message: 'Restaurant not found' });

    const restaurant = restaurantDoc
      ? {
          id: restaurantDoc.slug,
          name: restaurantDoc.name,
          location: restaurantDoc.location,
          rating: restaurantDoc.rating,
          cuisine: restaurantDoc.cuisine,
          description: restaurantDoc.description,
          image: restaurantDoc.image,
          coordinates: restaurantDoc.coordinates,
          category: restaurantDoc.category,
        }
      : fallbackRestaurant;

    // Keep menus distinct and predictable: prefer curated menus.
    if (curated.length) return res.status(200).json({ restaurant, menu: curated });

    if (!restaurantDoc) return res.status(200).json({ restaurant, menu: [] });

    const menuDocs = await MenuItem.find({ restaurant: restaurantDoc._id }).sort({ name: 1 });
    return res.status(200).json({
      restaurant,
      menu: menuDocs.map((m) => ({ id: m._id, name: m.name, price: m.price, image: m.image })),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch menu', error: error.message });
  }
});

// -----------------------------
// Reviews Schema & Endpoints
// -----------------------------
const Review = mongoose.models.Review || mongoose.model('Review', new mongoose.Schema({
  restaurantId: { type: String, required: true },
  userName: { type: String, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}));

const fallbackReviewsFile = path.join(__dirname, 'data', 'reviews.json');
const ensureReviewsFile = async () => {
  await fs.mkdir(path.dirname(fallbackReviewsFile), { recursive: true });
  try {
    await fs.access(fallbackReviewsFile);
  } catch {
    await fs.writeFile(fallbackReviewsFile, '[]', 'utf-8');
  }
};

const readFallbackReviews = async () => {
  await ensureReviewsFile();
  const data = await fs.readFile(fallbackReviewsFile, 'utf-8');
  return JSON.parse(data);
};

const writeFallbackReviews = async (reviews) => {
  await ensureReviewsFile();
  await fs.writeFile(fallbackReviewsFile, JSON.stringify(reviews, null, 2), 'utf-8');
};

app.get('/api/restaurants/:id/reviews', async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = mongoose.connection.readyState === 1;

    if (dbConnected) {
      const reviews = await Review.find({ restaurantId: id }).sort({ createdAt: -1 });
      return res.status(200).json(reviews);
    }

    const reviews = (await readFallbackReviews()).filter(r => r.restaurantId === id);
    reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.status(200).json(reviews);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch reviews', error: error.message });
  }
});

app.post('/api/restaurants/:id/reviews', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment, userName } = req.body;

    if (!rating || !comment || !userName) {
      return res.status(400).json({ message: 'Rating, comment and userName are required' });
    }

    const dbConnected = mongoose.connection.readyState === 1;
    let savedReview;

    if (dbConnected) {
      savedReview = await Review.create({
        restaurantId: id,
        userName,
        rating: Number(rating),
        comment
      });
      
      const reviews = await Review.find({ restaurantId: id });
      const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
      await Restaurant.findOneAndUpdate({ slug: id }, { rating: Number(avg.toFixed(1)) });
    } else {
      const reviews = await readFallbackReviews();
      savedReview = {
        _id: `review-local-${Date.now()}`,
        restaurantId: id,
        userName,
        rating: Number(rating),
        comment,
        createdAt: new Date().toISOString()
      };
      reviews.push(savedReview);
      await writeFallbackReviews(reviews);
    }

    return res.status(201).json(savedReview);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add review', error: error.message });
  }
});

// Coupons
app.get('/api/coupons', async (req, res) => {
  try {
    const dbConnected = mongoose.connection.readyState === 1;
    
    if (!dbConnected) {
      // Return seed coupons when MongoDB is not connected
      const activeCoupons = couponsSeed.filter(coupon => 
        coupon.isActive && new Date(coupon.expiryDate) > new Date()
      );
      return res.status(200).json(activeCoupons);
    }

    const coupons = await Coupon.find({
      isActive: true,
      expiryDate: { $gt: new Date() }
    }).sort({ createdAt: -1 });

    return res.status(200).json(coupons);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch coupons', error: error.message });
  }
});

app.post('/api/coupons/apply', async (req, res) => {
  try {
    const { code, totalAmount } = req.body;
    
    if (!code || !totalAmount || totalAmount <= 0) {
      return res.status(400).json({ message: 'Coupon code and total amount are required' });
    }

    const dbConnected = mongoose.connection.readyState === 1;
    let coupon;

    if (dbConnected) {
      coupon = await Coupon.findOne({
        code: code.toUpperCase(),
        isActive: true,
        expiryDate: { $gt: new Date() }
      });
    } else {
      // Fallback to seed coupons
      coupon = couponsSeed.find(c => 
        c.code === code.toUpperCase() && 
        c.isActive && 
        new Date(c.expiryDate) > new Date()
      );
    }

    if (!coupon) {
      return res.status(404).json({ message: 'Invalid or expired coupon code' });
    }

    if (totalAmount < coupon.minOrderAmount) {
      return res.status(400).json({ 
        message: `Minimum order amount of ₹${coupon.minOrderAmount} required` 
      });
    }

    let discountAmount;
    if (coupon.discountType === 'percentage') {
      discountAmount = Math.round((totalAmount * coupon.discountValue) / 100);
    } else {
      discountAmount = coupon.discountValue;
    }

    // Ensure discount doesn't exceed total amount
    discountAmount = Math.min(discountAmount, totalAmount);
    const finalTotal = totalAmount - discountAmount;

    return res.status(200).json({
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minOrderAmount: coupon.minOrderAmount
      },
      discountAmount,
      originalTotal: totalAmount,
      finalTotal,
      message: `Coupon applied successfully! You saved ₹${discountAmount}`
    });

  } catch (error) {
    return res.status(500).json({ message: 'Failed to apply coupon', error: error.message });
  }
});

// Payment endpoints
app.post('/api/payment/create-order', protect, async (req, res) => {
  try {
    const { amount, currency = 'INR' } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Invalid amount' });
    }

    const options = {
      amount: Math.round(amount * 100), // convert to paise format (e.g. 500 INR = 50000 paise)
      currency: currency,
      receipt: `receipt_${Date.now()}`
    };

    console.log('Creating real Razorpay order with options:', options);
    const order = await razorpay.orders.create(options);
    console.log('Razorpay order created successfully:', order);

    return res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt
    });

  } catch (error) {
    console.error('Order creation error:', error);
    return res.status(500).json({ message: 'Failed to create payment order', error: error.message });
  }
});

app.post('/api/payment/verify', protect, async (req, res) => {
  try {
    const { 
      razorpay_order_id, 
      razorpay_payment_id, 
      razorpay_signature,
      orderData 
    } = req.body;

    if (!razorpay_order_id || !orderData) {
      return res.status(400).json({ message: 'Payment verification details required' });
    }

    // Verify payment signature for real transactions
    if (razorpay_signature && razorpay_signature !== 'mock_signature') {
      const generated_signature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(razorpay_order_id + '|' + razorpay_payment_id)
        .digest('hex');

      if (generated_signature !== razorpay_signature) {
        console.error('Signature verification failed! Real: ', generated_signature, 'Received: ', razorpay_signature);
        return res.status(400).json({ message: 'Payment signature verification failed. Transaction is not authentic!' });
      }
      console.log('Real Razorpay payment signature verified successfully!');
    } else {
      console.log('Simulated payment verification passed:', {
        razorpay_order_id,
        razorpay_payment_id: razorpay_payment_id || `pay_mock_${Date.now()}`
      });
    }

    // Save order to database
    const dbConnected = mongoose.connection.readyState === 1;
    let savedOrder;

    if (dbConnected) {
      savedOrder = await Order.create({
        userId: req.userId,
        items: orderData.items,
        totalAmount: orderData.totalAmount,
        couponCode: orderData.couponCode,
        couponDiscount: orderData.couponDiscount,
        finalAmount: orderData.finalAmount,
        paymentStatus: 'paid',
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id || `pay_mock_${Date.now()}`,
        razorpaySignature: razorpay_signature || 'mock_signature',
        pickupTime: orderData.pickupTime || 'ASAP'
      });
    } else {
      // Fallback to file storage when MongoDB is not available
      const fallbackOrdersFile = path.join(__dirname, 'data', 'orders.json');
      await ensureUsersFile(); // Reuse existing directory creation
      
      try {
        const orders = JSON.parse(await fs.readFile(fallbackOrdersFile, 'utf-8'));
        const newOrder = {
          _id: `local-${Date.now()}`,
          userId: req.userId,
          orderStatus: 'preparing',
          ...orderData,
          paymentStatus: 'paid',
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id || `pay_mock_${Date.now()}`,
          razorpaySignature: razorpay_signature || 'mock_signature',
          createdAt: new Date().toISOString()
        };
        orders.push(newOrder);
        await fs.writeFile(fallbackOrdersFile, JSON.stringify(orders, null, 2), 'utf-8');
        savedOrder = newOrder;
      } catch (error) {
        // If file doesn't exist, create it
        const newOrder = [{
          _id: `local-${Date.now()}`,
          userId: req.userId,
          orderStatus: 'preparing',
          ...orderData,
          paymentStatus: 'paid',
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id || `pay_mock_${Date.now()}`,
          razorpaySignature: razorpay_signature || 'mock_signature',
          createdAt: new Date().toISOString()
        }];
        await fs.writeFile(fallbackOrdersFile, JSON.stringify(newOrder, null, 2), 'utf-8');
        savedOrder = newOrder[0];
      }
    }

    // Look up user details for receipt dispatching
    let userEmail = '';
    let userName = '';
    try {
      if (dbConnected) {
        const user = await User.findById(req.userId).select('name email');
        if (user) {
          userEmail = user.email;
          userName = user.name;
        }
      } else {
        const users = await readFallbackUsers();
        const user = users.find((u) => String(u._id) === String(req.userId));
        if (user) {
          userEmail = user.email;
          userName = user.name;
        }
      }

      if (userEmail && userName) {
        // Send order confirmation receipt email asynchronously
        sendOrderConfirmationEmail(userEmail, userName, savedOrder).catch(err => {
          console.error('Asynchronous order email notification failed:', err.message);
        });
      }
    } catch (lookupErr) {
      console.warn('Failed to retrieve user for order email notification:', lookupErr.message);
    }

    return res.status(200).json({
      message: 'Payment verified successfully',
      order: savedOrder,
      paymentId: razorpay_payment_id || `pay_mock_${Date.now()}`
    });

  } catch (error) {
    console.error('Payment verification error:', error);
    return res.status(500).json({ message: 'Payment verification failed', error: error.message });
  }
});

// -----------------------------
// Admin & Order Tracking Endpoints
// -----------------------------
app.get('/api/orders/:id', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = mongoose.connection.readyState === 1;

    if (dbConnected) {
      const order = await Order.findById(id);
      if (!order) return res.status(404).json({ message: 'Order not found' });
      return res.status(200).json(order);
    }

    const fallbackOrdersFile = path.join(__dirname, 'data', 'orders.json');
    const orders = JSON.parse(await fs.readFile(fallbackOrdersFile, 'utf-8'));
    // Handle both local-xxxx ID and object ID matches
    const order = orders.find(o => String(o._id) === String(id));
    if (!order) return res.status(404).json({ message: 'Order not found' });
    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch order details', error: error.message });
  }
});

app.get('/api/admin/orders', protect, async (req, res) => {
  try {
    const dbConnected = mongoose.connection.readyState === 1;

    if (dbConnected) {
      const orders = await Order.find().sort({ createdAt: -1 });
      return res.status(200).json(orders);
    }

    const fallbackOrdersFile = path.join(__dirname, 'data', 'orders.json');
    const orders = JSON.parse(await fs.readFile(fallbackOrdersFile, 'utf-8'));
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.status(200).json(orders);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch admin orders', error: error.message });
  }
});

app.put('/api/admin/orders/:id/status', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { orderStatus } = req.body;

    if (!orderStatus) {
      return res.status(400).json({ message: 'OrderStatus is required' });
    }

    const dbConnected = mongoose.connection.readyState === 1;
    let updatedOrder;

    if (dbConnected) {
      updatedOrder = await Order.findByIdAndUpdate(id, { orderStatus }, { new: true });
      if (!updatedOrder) return res.status(404).json({ message: 'Order not found' });
    } else {
      const fallbackOrdersFile = path.join(__dirname, 'data', 'orders.json');
      const orders = JSON.parse(await fs.readFile(fallbackOrdersFile, 'utf-8'));
      const index = orders.findIndex(o => String(o._id) === String(id));
      if (index === -1) return res.status(404).json({ message: 'Order not found' });
      
      orders[index].orderStatus = orderStatus;
      await fs.writeFile(fallbackOrdersFile, JSON.stringify(orders, null, 2), 'utf-8');
      updatedOrder = orders[index];
    }

    return res.status(200).json(updatedOrder);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update order status', error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
