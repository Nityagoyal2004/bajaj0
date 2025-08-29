const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

const PORT = process.env.PORT || 3000;

function normalizeFullName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')         
    .replace(/[^a-z0-9_]/g, '')    
    .replace(/_+/g, '_');          
}

function parseDobToDDMMYYYY(dob) {
  if (!dob) return null;
  let s = String(dob).trim();
  let m;
  if ((m = s.match(/^(\d{2})[-\/\.](\d{2})[-\/\.](\d{4})$/))) {
    return `${m[1]}${m[2]}${m[3]}`;
  }
  if ((m = s.match(/^(\d{4})[-\/\.](\d{2})[-\/\.](\d{2})$/))) {
    return `${m[3]}${m[2]}${m[1]}`;
  }
  if ((m = s.match(/^(\d{2})(\d{2})(\d{4})$/))) {
    return `${m[1]}${m[2]}${m[3]}`;
  }
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) {
    return `${m[3]}${m[2]}${m[1]}`;
  }
  const digits = s.replace(/\D/g, '');
  if (digits.length === 8) {
    return digits;
  }
  return null;
}

function flattenDeep(arr) {
  if (!Array.isArray(arr)) return [arr];
  if (Array.prototype.flat) return arr.flat(Infinity);
  const out = [];
  (function f(a){
    for (const x of a) {
      if (Array.isArray(x)) f(x); else out.push(x);
    }
  })(arr);
  return out;
}

function isNumericString(s) {
  return /^-?\d+(\.\d+)?$/.test(String(s).trim());
}

app.post('/bfhl', (req, res) => {
  try {
    const { full_name, dob, email, roll_number, array } = req.body || {};
    if (!full_name || !dob || !email || !roll_number) {
      return res.status(400).json({
        status: 'failed',
        is_success: false,
        message: 'Required fields: full_name, dob, email, roll_number',
      });
    }

    const dobDDMMYYYY = parseDobToDDMMYYYY(dob);
    if (!dobDDMMYYYY) {
      return res.status(400).json({
        status: 'failed',
        is_success: false,
        message: 'Could not parse',
      });
    }

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(email)) {
      return res.status(400).json({
        status: 'failed',
        is_success: false,
        message: 'Invalid email format.',
      });
    }

    const normalizedFull = normalizeFullName(full_name);
    const user_id = `${normalizedFull}_${dobDDMMYYYY}`;

    const items = flattenDeep(array || []);
    const numbers = [];
    let sum_of_numbers = 0;
    const alphabets = [];           
    const alphabets_upper = [];
    const special_chars = [];

    for (const it of items) {
      if (typeof it === 'number') {
        numbers.push(it);
        sum_of_numbers += it;
        continue;
      }
      if (isNumericString(it)) {
        const n = parseFloat(String(it).trim());
        numbers.push(n);
        sum_of_numbers += n;
        continue;
      }

      const s = String(it);
      for (const ch of s) {
        if (/[a-zA-Z]/.test(ch)) {
          alphabets.push(ch);
          alphabets_upper.push(ch.toUpperCase());
        } else if (/[0-9]/.test(ch)) {
          const n = Number(ch);
          numbers.push(n);
          sum_of_numbers += n;
        } else {
          special_chars.push(ch);
        }
      }
    }

    const even_numbers = [];
    const odd_numbers = [];
    for (const n of numbers) {
      if (Number.isInteger(n)) {
        if (n % 2 === 0) even_numbers.push(n);
        else odd_numbers.push(n);
      }
    }

    const reversedLetters = alphabets.slice().reverse();
    const alternatingCapsConcat = reversedLetters
      .map((ch, idx) => (idx % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase()))
      .join('');

    const response = {
      status: 'success',
      is_success: true,
      user_id,
      email_id: email,
      college_roll_number: roll_number,
      even_numbers,
      odd_numbers,
      alphabets: alphabets_upper,
      special_characters: special_chars,
      sum_of_numbers,
      alternating_caps_concat: alternatingCapsConcat
    };

    return res.status(200).json(response);

  } catch (err) {
    console.error('Server error:', err);
    return res.status(500).json({
      status: 'failed',
      is_success: false,
      message: 'Internal server error'
    });
  }
});

app.get('/', (req,res) => res.send('BFHL API is running') );

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
