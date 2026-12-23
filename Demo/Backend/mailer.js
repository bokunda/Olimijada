const nodemailer = require('nodemailer');
const config = require('./config');

const podesen = Boolean(config.mailUser && config.mailPass);
const transporter = podesen ? nodemailer.createTransport({
	service: 'gmail',
	auth: { user: config.mailUser, pass: config.mailPass }
}) : null;

exports.sendMail = function(email, sub, poruka)
{
	if (!podesen)
	{
		console.warn('Mejl nije poslat: MAIL_USER i MAIL_PASS nisu podeseni.');
		return;
	}

	transporter.sendMail({
		from: config.mailUser,
		to: email,
		subject: sub,
		text: poruka
	});
};
